"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { messageOf } from "@/lib/action";
import { UserError } from "@/lib/auth";
import type { ActionResult } from "@/lib/action-result";
import { appUrl } from "@/lib/brand";
import { features } from "@/lib/env";
import { isoToDate, todayISO } from "@/lib/dates";
import { sendEmail } from "@/lib/server/email";
import { inquiryEmail } from "@/lib/server/email-templates";
import { touchReminders } from "@/lib/server/notifications";

const inquiryInput = z.object({
  handle: z.string().min(1).max(40),
  name: z.string().trim().min(2, "Your name, please").max(80),
  email: z.email("A valid email, please").max(160),
  company: z.string().trim().min(2, "Your brand or company").max(120),
  budget: z.string().trim().max(60).optional(),
  message: z.string().trim().min(20, "Tell them a little more about the campaign").max(3000),
  website: z.string().max(200).optional(), // honeypot: people never fill it
  startedAt: z.number().int(),
  turnstileToken: z.string().max(4000).optional(),
});

export type InquiryInput = z.input<typeof inquiryInput>;

async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  if (!features.turnstile()) return true;
  if (!token) return false;
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token, remoteip: ip }),
  });
  const data = (await res.json().catch(() => ({}))) as { success?: boolean };
  return Boolean(data.success);
}

/** A brand asks to work with a creator from their public media kit. */
export async function submitInquiry(raw: InquiryInput): Promise<ActionResult> {
  try {
    const v = inquiryInput.parse(raw);
    // Bots fill hidden fields and submit instantly; quietly accept and drop.
    if (v.website || Date.now() - v.startedAt < 2500) return { ok: true, data: undefined };

    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
    const ipHash = createHash("sha256").update(`${ip}:${process.env.CRON_SECRET ?? "dulypaid"}`).digest("hex").slice(0, 32);
    if (!(await verifyTurnstile(v.turnstileToken, ip))) throw new UserError("Please complete the check and try again.");

    const ws = await prisma.workspace.findUnique({ where: { handle: v.handle.toLowerCase() } });
    if (!ws || !ws.publicEnabled) throw new UserError("This page isn't taking inquiries right now.");

    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const [byIp, byEmail] = await Promise.all([
      prisma.inquiry.count({ where: { ipHash, createdAt: { gt: hourAgo } } }),
      prisma.inquiry.count({ where: { workspaceId: ws.id, email: v.email.toLowerCase(), createdAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
    ]);
    if (byIp >= 5 || byEmail >= 3) throw new UserError("Thanks, we've already got your message. They'll be in touch.");

    const deal = await prisma.$transaction(async (tx) => {
      const existing = await tx.brand.findFirst({
        where: { workspaceId: ws.id, name: { equals: v.company, mode: "insensitive" } },
        select: { id: true },
      });
      const brandId = existing?.id ?? (await tx.brand.create({ data: { workspaceId: ws.id, name: v.company } })).id;
      if (!existing) {
        await tx.brandContact.create({ data: { brandId, name: v.name, email: v.email.toLowerCase(), isBilling: false, role: "Inquiry" } });
      }
      const deal = await tx.deal.create({
        data: {
          workspaceId: ws.id,
          brandId,
          title: `Inquiry from ${v.company}`.slice(0, 140),
          stage: "INBOUND",
          platforms: [],
          amount: 0,
          agencyFeeBps: ws.defaultAgencyFeeBps,
          agencyFeeMode: ws.defaultAgencyMode,
          tdsPreset: ws.defaultTdsPreset,
          tdsBps: ws.defaultTdsBps,
          gstBps: ws.defaultGstBps,
          supplyType: ws.gstRegistered ? "INTRA" : "NONE",
          paymentTermsDays: ws.defaultTermsDays,
          termsFrom: ws.defaultTermsFrom,
          bookedOn: isoToDate(todayISO()),
          source: "INQUIRY",
          notes: `${v.message}\n\nFrom ${v.name} <${v.email}>${v.budget ? `\nBudget: ${v.budget}` : ""}`.slice(0, 5000),
        },
      });
      await tx.inquiry.create({
        data: {
          workspaceId: ws.id,
          name: v.name,
          email: v.email.toLowerCase(),
          company: v.company,
          budget: v.budget || null,
          message: v.message,
          status: "NEW",
          dealId: deal.id,
          ipHash,
        },
      });
      await tx.activity.create({
        data: { workspaceId: ws.id, dealId: deal.id, type: "inquiry", message: `Inquiry from ${v.name} (${v.company}) via your media kit` },
      });
      await tx.notification.create({
        data: {
          workspaceId: ws.id,
          key: `inquiry:${deal.id}`,
          category: "CAMPAIGN",
          kind: "inquiry",
          severity: "WARN",
          subject: v.company,
          title: "New inquiry from your media kit",
          detail: `${v.name} · ${v.budget ? `budget ${v.budget} · ` : ""}reply within a day to stay top of mind`,
          href: `/deals/${deal.id}`,
          // Not produced by the reminders engine: it stays until read (see MANUAL_KEY).
        },
      });
      return deal;
    });
    void touchReminders(ws.id).catch(() => {});

    if (features.email()) {
      const owners = await prisma.membership.findMany({
        where: { workspaceId: ws.id, role: { in: ["OWNER", "MANAGER"] } },
        include: { user: { select: { email: true } } },
      });
      const mail = inquiryEmail({
        workspaceName: ws.name,
        name: v.name,
        company: v.company,
        email: v.email,
        budget: v.budget || null,
        message: v.message,
        url: `${appUrl()}/deals/${deal.id}`,
      });
      await sendEmail({
        to: owners.map((o) => o.user.email),
        replyTo: v.email,
        subject: `New inquiry: ${v.company}`,
        html: mail.html,
        text: mail.text,
      }).catch((e) => console.error("[inquiry] email failed", e));
    }
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}
