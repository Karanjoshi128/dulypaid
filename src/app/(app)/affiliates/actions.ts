"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { UserError } from "@/lib/auth";
import { isoToDate } from "@/lib/dates";
import { EARNING_STATUSES, NETWORKS } from "@/lib/labels";
import { httpUrl, id, optHttpUrl, optIsoDate, optText, paise, reqText, slugify } from "@/lib/validation";
import { assertCanAddLink } from "@/lib/server/plan";
import { appUrl } from "@/lib/brand";

// ---------------------------------------------------------------- programs

const programInput = z.object({
  id: id.optional(),
  name: reqText(120, "Program name"),
  network: z.enum(NETWORKS),
  commission: optText(120),
  cookieDays: z.number().int().min(0).max(365).nullable(),
  payoutThreshold: paise.nullable(),
  payoutNote: optText(200),
  dashboardUrl: optHttpUrl,
  notes: optText(1000),
});

export type ProgramInput = z.input<typeof programInput>;

export async function saveProgram(raw: ProgramInput) {
  return runAction("write", async (ctx) => {
    const v = programInput.parse(raw);
    const data = { ...v, id: undefined };
    if (v.id) {
      const res = await prisma.affiliateProgram.updateMany({ where: { id: v.id, workspaceId: ctx.workspaceId }, data });
      if (!res.count) throw new UserError("That program no longer exists.");
    } else {
      await prisma.affiliateProgram.create({ data: { ...data, workspaceId: ctx.workspaceId } });
    }
    revalidatePath("/affiliates");
    return null;
  });
}

export async function archiveProgram(programId: string) {
  return runAction("write", async (ctx) => {
    await prisma.affiliateProgram.updateMany({ where: { id: programId, workspaceId: ctx.workspaceId }, data: { archivedAt: new Date() } });
    revalidatePath("/affiliates");
    return null;
  });
}

// ------------------------------------------------------------------- links

const linkInput = z.object({
  id: id.optional(),
  title: reqText(120, "Title"),
  url: httpUrl,
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])?$/, "Use 2-48 lowercase letters, numbers or hyphens")
    .nullish()
    .transform((v) => (v ? v : null)),
  couponCode: optText(40),
  programId: id.nullish(),
  showOnPage: z.boolean(),
});

export type LinkInput = z.input<typeof linkInput>;

async function freeSlug(base: string): Promise<string> {
  const clean = slugify(base).slice(0, 36) || "link";
  for (let i = 0; i < 5; i++) {
    const s = i === 0 ? clean : `${clean}-${randomBytes(2).toString("hex")}`;
    if (!(await prisma.affiliateLink.findUnique({ where: { slug: s }, select: { id: true } }))) return s;
  }
  return `${clean}-${randomBytes(4).toString("hex")}`;
}

export async function saveLink(raw: LinkInput) {
  return runAction("write", async (ctx) => {
    const v = linkInput.parse(raw);
    const dest = new URL(v.url);
    if (dest.host === new URL(appUrl()).host && dest.pathname.startsWith("/l/")) {
      throw new UserError("A tracked link can't point to another tracked link.");
    }
    if (v.programId) {
      const ok = await prisma.affiliateProgram.findFirst({ where: { id: v.programId, workspaceId: ctx.workspaceId }, select: { id: true } });
      if (!ok) throw new UserError("That program no longer exists.");
    }
    if (v.slug) {
      const taken = await prisma.affiliateLink.findUnique({ where: { slug: v.slug }, select: { id: true } });
      if (taken && taken.id !== v.id) throw new UserError("That short link is taken. Try another.");
    }
    const data = {
      title: v.title,
      url: v.url,
      couponCode: v.couponCode,
      programId: v.programId ?? null,
      showOnPage: v.showOnPage,
    };
    if (v.id) {
      const res = await prisma.affiliateLink.updateMany({
        where: { id: v.id, workspaceId: ctx.workspaceId },
        data: { ...data, ...(v.slug ? { slug: v.slug } : {}) },
      });
      if (!res.count) throw new UserError("That link no longer exists.");
    } else {
      await assertCanAddLink(ctx.workspace);
      const count = await prisma.affiliateLink.count({ where: { workspaceId: ctx.workspaceId } });
      await prisma.affiliateLink.create({
        data: {
          ...data,
          workspaceId: ctx.workspaceId,
          slug: v.slug ?? (await freeSlug(`${ctx.workspace.handle}-${v.title}`)),
          sortOrder: count,
        },
      });
    }
    revalidatePath("/affiliates");
    revalidatePath(`/c/${ctx.workspace.handle}`);
    return null;
  });
}

export async function archiveLink(linkId: string) {
  return runAction("write", async (ctx) => {
    await prisma.affiliateLink.updateMany({ where: { id: linkId, workspaceId: ctx.workspaceId }, data: { archivedAt: new Date() } });
    revalidatePath("/affiliates");
    revalidatePath(`/c/${ctx.workspace.handle}`);
    return null;
  });
}

// ---------------------------------------------------------------- earnings

const earningInput = z.object({
  id: id.optional(),
  programId: id,
  month: z.string().regex(/^\d{4}-\d{2}$/, "Pick a month"),
  amount: paise,
  orders: z.number().int().min(0).max(1_000_000).nullable(),
  clicks: z.number().int().min(0).max(100_000_000).nullable(),
  status: z.enum(EARNING_STATUSES),
  paidOn: optIsoDate,
  notes: optText(300),
});

export type EarningInput = z.input<typeof earningInput>;

export async function saveEarning(raw: EarningInput) {
  return runAction("write", async (ctx) => {
    const v = earningInput.parse(raw);
    const program = await prisma.affiliateProgram.findFirst({ where: { id: v.programId, workspaceId: ctx.workspaceId }, select: { id: true } });
    if (!program) throw new UserError("Pick a program.");
    const data = {
      programId: v.programId,
      month: isoToDate(`${v.month}-01`),
      amount: v.amount,
      orders: v.orders,
      clicks: v.clicks,
      status: v.status,
      paidOn: v.status === "PAID" && v.paidOn ? isoToDate(v.paidOn) : null,
      notes: v.notes,
    };
    if (v.id) {
      const res = await prisma.affiliateEarning.updateMany({ where: { id: v.id, workspaceId: ctx.workspaceId }, data });
      if (!res.count) throw new UserError("That entry no longer exists.");
    } else {
      await prisma.affiliateEarning.create({ data: { ...data, workspaceId: ctx.workspaceId } });
    }
    revalidatePath("/affiliates");
    return null;
  });
}

export async function deleteEarning(earningId: string) {
  return runAction("write", async (ctx) => {
    await prisma.affiliateEarning.deleteMany({ where: { id: earningId, workspaceId: ctx.workspaceId } });
    revalidatePath("/affiliates");
    return null;
  });
}
