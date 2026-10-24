"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { actorName, UserError, WORKSPACE_COOKIE } from "@/lib/auth";
import { currentFY } from "@/lib/dates";
import { features } from "@/lib/env";
import { appUrl } from "@/lib/brand";
import { TDS_PRESETS, tdsBpsFor } from "@/lib/finance";
import { gstinState } from "@/lib/gst";
import { formatInvoiceNumber, PREFIX_RE } from "@/lib/invoice-number";
import { bps, optEmail, optGstin, optIfsc, optPan, optText, optUdyam, optUpi, reqText, stateCode } from "@/lib/validation";
import { assertCanAddMember } from "@/lib/server/plan";
import { touchReminders } from "@/lib/server/notifications";
import { sendEmail } from "@/lib/server/email";
import { inviteEmail } from "@/lib/server/email-templates";
import { BUCKET } from "@/lib/server/storage";
import { createServiceClient } from "@/lib/supabase/server";

export async function saveUserName(name: string) {
  return runAction("read", async (ctx) => {
    const n = reqText(80, "Name").parse(name);
    await prisma.user.update({ where: { id: ctx.user.id }, data: { name: n } });
    revalidatePath("/", "layout");
    return null;
  });
}

const businessInput = z
  .object({
    legalName: optText(160),
    pan: optPan,
    gstRegistered: z.boolean(),
    gstin: optGstin,
    gstFrequency: z.enum(["MONTHLY", "QUARTERLY"]),
    stateCode,
    addressLine1: optText(160),
    addressLine2: optText(160),
    city: optText(80),
    pincode: z
      .string()
      .nullish()
      .transform((v) => (v ? v.trim() : null))
      .refine((v) => v === null || /^\d{6}$/.test(v), "PIN codes have 6 digits"),
    businessEmail: optEmail,
    phone: optText(20),
    msmeRegistered: z.boolean(),
    udyamNumber: optUdyam,
  })
  .refine((v) => !v.gstRegistered || v.gstin, { message: "Add your GSTIN, or switch off GST registration", path: ["gstin"] })
  .refine((v) => !v.msmeRegistered || v.udyamNumber, { message: "Add your Udyam number", path: ["udyamNumber"] })
  .refine((v) => !v.gstin || !v.stateCode || gstinState(v.gstin) === v.stateCode, {
    message: "Your GSTIN's first two digits don't match the state you picked",
    path: ["stateCode"],
  });

export type BusinessInput = z.input<typeof businessInput>;

export async function saveBusiness(raw: BusinessInput) {
  return runAction("settings", async (ctx) => {
    const v = businessInput.parse(raw);
    await prisma.workspace.update({
      where: { id: ctx.workspaceId },
      data: { ...v, gstin: v.gstRegistered ? v.gstin : null, stateCode: v.stateCode ?? (v.gstin ? gstinState(v.gstin) : null) },
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/settings", "layout");
    return null;
  });
}

const invoicingInput = z.object({
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .refine((p) => PREFIX_RE.test(p), "1-5 letters, numbers or hyphens"),
  nextNumber: z.number().int().min(1).max(9999).nullable(),
  sacCode: z.string().trim().regex(/^\d{4,8}$/, "SAC codes are 4-8 digits"),
  signatoryName: optText(80),
  bankName: optText(120),
  bankAccountName: optText(120),
  bankAccountNumber: z
    .string()
    .nullish()
    .transform((v) => (v ? v.replace(/\s/g, "") : null))
    .refine((v) => v === null || /^\d{9,18}$/.test(v), "Account numbers have 9-18 digits"),
  bankIfsc: optIfsc,
  upiId: optUpi,
  invoiceNotes: optText(1000),
});

export type InvoicingInput = z.input<typeof invoicingInput>;

export async function saveInvoicing(raw: InvoicingInput) {
  return runAction("settings", async (ctx) => {
    const v = invoicingInput.parse(raw);
    const fy = currentFY();
    await prisma.$transaction(async (tx) => {
      if (v.nextNumber !== null) {
        const counter = await tx.invoiceCounter.findUnique({ where: { workspaceId_fy: { workspaceId: ctx.workspaceId, fy } } });
        const used = counter?.lastSeq ?? 0;
        if (v.nextNumber <= used) {
          throw new UserError(`Invoice ${formatInvoiceNumber(v.invoicePrefix, fy, used)} is already issued, so the next number must be ${used + 1} or more.`);
        }
        await tx.invoiceCounter.upsert({
          where: { workspaceId_fy: { workspaceId: ctx.workspaceId, fy } },
          create: { workspaceId: ctx.workspaceId, fy, lastSeq: v.nextNumber - 1 },
          update: { lastSeq: v.nextNumber - 1 },
        });
      }
      await tx.workspace.update({
        where: { id: ctx.workspaceId },
        data: {
          invoicePrefix: v.invoicePrefix,
          sacCode: v.sacCode,
          signatoryName: v.signatoryName,
          bankName: v.bankName,
          bankAccountName: v.bankAccountName,
          bankAccountNumber: v.bankAccountNumber,
          bankIfsc: v.bankIfsc,
          upiId: v.upiId,
          invoiceNotes: v.invoiceNotes,
        },
      });
    });
    revalidatePath("/settings", "layout");
    return null;
  });
}

const defaultsInput = z.object({
  agencyName: optText(120),
  defaultAgencyFeeBps: bps(5000),
  defaultAgencyMode: z.enum(["DEDUCTED", "PAID_BY_ME"]),
  defaultTdsPreset: z.enum(TDS_PRESETS.map((p) => p.id) as [string, ...string[]]),
  defaultTdsBps: bps(3000),
  defaultGstBps: bps(4000),
  defaultTermsDays: z.number().int().min(0).max(365),
  defaultTermsFrom: z.enum(["INVOICE", "GO_LIVE"]),
  reminderLeadDays: z.number().int().min(1).max(30),
  msmeBankRateBps: bps(2000),
  trackAdvanceTax: z.boolean(),
  itrDueOn: z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "Use MM-DD"),
});

export type DefaultsInput = z.input<typeof defaultsInput>;

export async function saveDefaults(raw: DefaultsInput) {
  return runAction("settings", async (ctx) => {
    const v = defaultsInput.parse(raw);
    await prisma.workspace.update({
      where: { id: ctx.workspaceId },
      data: { ...v, defaultTdsBps: tdsBpsFor(v.defaultTdsPreset, v.defaultTdsBps) },
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/settings", "layout");
    return null;
  });
}

export async function saveDigest(frequency: string) {
  return runAction("read", async (ctx) => {
    const f = z.enum(["DAILY", "WEEKLY", "OFF"]).parse(frequency);
    await prisma.membership.update({ where: { id: ctx.membership.id }, data: { digest: f } });
    revalidatePath("/settings/notifications");
    revalidatePath("/reminders");
    return null;
  });
}

// -------------------------------------------------------------------- team

const ROLES = ["OWNER", "MANAGER", "ACCOUNTANT", "VIEWER"] as const;

export async function inviteMember(emailRaw: string, roleRaw: string) {
  return runAction("admin", async (ctx) => {
    const email = z.email("Enter a valid email").parse(emailRaw.trim().toLowerCase());
    const role = z.enum(ROLES).parse(roleRaw);
    const existing = await prisma.membership.findFirst({ where: { workspaceId: ctx.workspaceId, user: { email } } });
    if (existing) throw new UserError("They're already in this workspace.");
    await assertCanAddMember(ctx.workspace);
    const token = randomBytes(24).toString("base64url");
    await prisma.invite.upsert({
      where: { workspaceId_email: { workspaceId: ctx.workspaceId, email } },
      create: { workspaceId: ctx.workspaceId, email, role, token, invitedBy: actorName(ctx), expiresAt: new Date(Date.now() + 14 * 864e5) },
      update: { role, token, invitedBy: actorName(ctx), expiresAt: new Date(Date.now() + 14 * 864e5), acceptedAt: null },
    });
    const url = `${appUrl()}/invite/${token}`;
    let emailed = false;
    if (features.email()) {
      const mail = inviteEmail({ inviter: actorName(ctx), workspaceName: ctx.workspace.name, role: role.toLowerCase(), url });
      try {
        await sendEmail({ to: email, replyTo: ctx.email, subject: `${actorName(ctx)} invited you to ${ctx.workspace.name}`, html: mail.html, text: mail.text });
        emailed = true;
      } catch (e) {
        console.error("[invite] email failed", e);
      }
    }
    revalidatePath("/settings/team");
    return { url, emailed };
  });
}

export async function revokeInvite(inviteId: string) {
  return runAction("admin", async (ctx) => {
    await prisma.invite.deleteMany({ where: { id: inviteId, workspaceId: ctx.workspaceId } });
    revalidatePath("/settings/team");
    return null;
  });
}

export async function changeRole(membershipId: string, roleRaw: string) {
  return runAction("admin", async (ctx) => {
    const role = z.enum(ROLES).parse(roleRaw);
    const m = await prisma.membership.findFirst({ where: { id: membershipId, workspaceId: ctx.workspaceId } });
    if (!m) throw new UserError("That member no longer exists.");
    if (m.role === "OWNER" && role !== "OWNER") {
      const owners = await prisma.membership.count({ where: { workspaceId: ctx.workspaceId, role: "OWNER" } });
      if (owners <= 1) throw new UserError("A workspace needs at least one owner.");
    }
    await prisma.membership.update({ where: { id: membershipId }, data: { role } });
    revalidatePath("/settings/team");
    return null;
  });
}

export async function removeMember(membershipId: string) {
  return runAction("admin", async (ctx) => {
    const m = await prisma.membership.findFirst({ where: { id: membershipId, workspaceId: ctx.workspaceId } });
    if (!m) throw new UserError("That member no longer exists.");
    if (m.role === "OWNER") {
      const owners = await prisma.membership.count({ where: { workspaceId: ctx.workspaceId, role: "OWNER" } });
      if (owners <= 1) throw new UserError("You can't remove the only owner.");
    }
    await prisma.membership.delete({ where: { id: membershipId } });
    revalidatePath("/settings/team");
    return null;
  });
}

export async function leaveWorkspace() {
  return runAction("read", async (ctx) => {
    if (ctx.role === "OWNER") {
      const owners = await prisma.membership.count({ where: { workspaceId: ctx.workspaceId, role: "OWNER" } });
      if (owners <= 1) throw new UserError("Make someone else an owner first, or delete the workspace.");
    }
    await prisma.membership.delete({ where: { id: ctx.membership.id } });
    (await cookies()).delete(WORKSPACE_COOKIE);
    return null;
  });
}

// -------------------------------------------------------------------- data

export async function deleteWorkspace(confirmHandle: string) {
  return runAction("admin", async (ctx) => {
    if (confirmHandle.trim().toLowerCase() !== ctx.workspace.handle) throw new UserError("Type the handle exactly to confirm.");
    if (ctx.workspace.razorpaySubscriptionId && ctx.workspace.subscriptionStatus === "active") {
      throw new UserError("Cancel the subscription in Billing first.");
    }
    if (features.storage()) {
      const files = await prisma.attachment.findMany({ where: { workspaceId: ctx.workspaceId }, select: { path: true } });
      if (files.length) {
        await createServiceClient().storage.from(BUCKET).remove(files.map((f) => f.path)).catch(() => {});
      }
    }
    await prisma.workspace.delete({ where: { id: ctx.workspaceId } });
    (await cookies()).delete(WORKSPACE_COOKIE);
    return null;
  });
}
