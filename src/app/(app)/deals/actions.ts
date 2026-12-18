"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { features } from "@/lib/env";
import { actorName, UserError } from "@/lib/auth";
import { addDays, isoToDate, todayISO } from "@/lib/dates";
import { supplyTypeFor } from "@/lib/gst";
import { tdsBpsFor, TDS_PRESETS } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import {
  DELIVERABLE_STATUS_LABEL,
  DELIVERABLE_STATUSES,
  DELIVERABLE_TYPES,
  PLATFORMS,
  STAGE_LABEL,
  STAGES,
  deliverableLabel,
} from "@/lib/labels";
import { bps, id, isoDate, optEmail, optHttpUrl, optIsoDate, optText, paise, reqText, stateCode } from "@/lib/validation";
import { logActivity, syncDealStage } from "@/lib/server/deal-ops";
import { assertCanAddDeal } from "@/lib/server/plan";
import { touchReminders } from "@/lib/server/notifications";
import { removeObjects } from "@/lib/server/storage";

const deliverableInput = z.object({
  type: z.enum(DELIVERABLE_TYPES),
  platform: z.enum(PLATFORMS),
  quantity: z.number().int().min(1).max(99),
  title: optText(120),
  draftDueOn: optIsoDate,
  goLiveOn: optIsoDate,
});

/** Optional brand contact from the new-deal form. Saved only if the brand has none yet. */
const contactInput = z.object({
  name: optText(120),
  email: optEmail,
  phone: z
    .string()
    .nullish()
    .transform((v) => (v ? v.trim() : null))
    .refine((v) => v === null || /^[+\d][\d\s-]{6,18}$/.test(v), "Enter a valid phone number"),
});

const dealInput = z.object({
  id: id.optional(),
  brandId: id.nullish(),
  brandName: optText(120),
  /** State for a brand created from this form (place of supply). */
  brandStateCode: stateCode.optional(),
  title: reqText(140, "Campaign name"),
  stage: z.enum(STAGES),
  platforms: z.array(z.enum(PLATFORMS)).max(13),
  amount: paise,
  agencyFeeBps: bps(5000),
  agencyFeeMode: z.enum(["DEDUCTED", "PAID_BY_ME"]),
  agencyName: optText(120),
  tdsPreset: z.enum(TDS_PRESETS.map((p) => p.id) as [string, ...string[]]),
  tdsBps: bps(3000),
  gstBps: bps(4000),
  supplyType: z.enum(["AUTO", "INTRA", "INTER", "EXPORT", "NONE"]),
  paymentTermsDays: z.number().int().min(0).max(365),
  termsFrom: z.enum(["INVOICE", "GO_LIVE"]),
  bookedOn: isoDate,
  goLiveOn: optIsoDate,
  isBarter: z.boolean(),
  exclusivityUntil: optIsoDate,
  usageRightsUntil: optIsoDate,
  briefUrl: optHttpUrl,
  notes: optText(5000),
  source: z.enum(["MANUAL", "AI", "INQUIRY"]).optional(),
  deliverables: z.array(deliverableInput).max(40).optional(),
  contact: contactInput.optional(),
});

export type DealInput = z.input<typeof dealInput>;

export async function saveDeal(raw: DealInput) {
  return runAction("write", async (ctx) => {
    const v = dealInput.parse(raw);
    const ws = ctx.workspace;
    const actor = actorName(ctx);

    const result = await prisma.$transaction(async (tx) => {
      // Brand: pick an existing one, or create by name (reusing a case-insensitive match).
      let brandId = v.brandId ?? null;
      if (brandId) {
        const ok = await tx.brand.findFirst({ where: { id: brandId, workspaceId: ws.id }, select: { id: true } });
        if (!ok) throw new UserError("That brand no longer exists.");
      } else {
        const name = v.brandName?.trim();
        if (!name) throw new UserError("Pick a brand or type a new brand name.");
        const existing = await tx.brand.findFirst({
          where: { workspaceId: ws.id, name: { equals: name, mode: "insensitive" } },
          select: { id: true },
        });
        brandId =
          existing?.id ??
          (await tx.brand.create({ data: { workspaceId: ws.id, name, stateCode: v.brandStateCode ?? null } })).id;
      }
      const brand = await tx.brand.findUniqueOrThrow({ where: { id: brandId }, select: { stateCode: true, name: true } });
      const supplyType =
        v.supplyType === "AUTO" ? supplyTypeFor(ws.gstRegistered, ws.stateCode, brand.stateCode) : v.supplyType;

      const data = {
        brandId,
        title: v.title,
        stage: v.stage,
        platforms: v.platforms,
        amount: v.amount,
        agencyFeeBps: v.agencyFeeBps,
        agencyFeeMode: v.agencyFeeMode,
        agencyName: v.agencyName,
        tdsPreset: v.tdsPreset,
        tdsBps: tdsBpsFor(v.tdsPreset, v.tdsBps),
        gstBps: v.gstBps,
        supplyType,
        paymentTermsDays: v.paymentTermsDays,
        termsFrom: v.termsFrom,
        bookedOn: isoToDate(v.bookedOn),
        goLiveOn: v.goLiveOn ? isoToDate(v.goLiveOn) : null,
        isBarter: v.isBarter,
        exclusivityUntil: v.exclusivityUntil ? isoToDate(v.exclusivityUntil) : null,
        usageRightsUntil: v.usageRightsUntil ? isoToDate(v.usageRightsUntil) : null,
        briefUrl: v.briefUrl,
        notes: v.notes,
        closedAt: v.stage === "CLOSED" ? new Date() : null,
      };

      if (v.id) {
        const prev = await tx.deal.findFirst({ where: { id: v.id, workspaceId: ws.id } });
        if (!prev) throw new UserError("That deal no longer exists.");
        await tx.deal.update({ where: { id: v.id }, data: { ...data, closedAt: v.stage === "CLOSED" ? (prev.closedAt ?? new Date()) : null } });
        const changes: string[] = [];
        if (prev.amount !== v.amount) changes.push(`value ${formatINR(prev.amount)} → ${formatINR(v.amount)}`);
        if (prev.stage !== v.stage) changes.push(`stage → ${STAGE_LABEL[v.stage]}`);
        await logActivity(tx, {
          workspaceId: ws.id,
          dealId: v.id,
          actor,
          type: "edit",
          message: changes.length ? `Updated ${changes.join(", ")}` : "Updated deal details",
        });
        return { id: v.id };
      }

      await assertCanAddDeal(ws);
      const deal = await tx.deal.create({
        data: { ...data, workspaceId: ws.id, source: v.source ?? "MANUAL" },
      });
      if (v.deliverables?.length) {
        await tx.deliverable.createMany({
          data: v.deliverables.map((d, i) => ({
            workspaceId: ws.id,
            dealId: deal.id,
            type: d.type,
            platform: d.platform,
            quantity: d.quantity,
            title: d.title,
            draftDueOn: d.draftDueOn ? isoToDate(d.draftDueOn) : null,
            goLiveOn: d.goLiveOn ? isoToDate(d.goLiveOn) : null,
            sortOrder: i,
          })),
        });
      }
      // The brand contact is who invoices and WhatsApp nudges go to; only add one if the brand has none.
      const c = v.contact;
      if (c && (c.name || c.email || c.phone)) {
        const hasContact = await tx.brandContact.count({ where: { brandId } });
        if (!hasContact) {
          await tx.brandContact.create({
            data: { brandId, name: c.name ?? `${brand.name} team`, email: c.email, phone: c.phone, isBilling: true },
          });
        }
      }
      await logActivity(tx, {
        workspaceId: ws.id,
        dealId: deal.id,
        actor,
        type: "create",
        message: `Deal created with ${brand.name} for ${formatINR(v.amount)}${v.source === "AI" ? " from a pasted brief" : ""}`,
      });
      return { id: deal.id };
    });

    await touchReminders(ws.id);
    revalidatePath("/deals");
    revalidatePath(`/deals/${result.id}`);
    if (v.contact && !v.id) revalidatePath("/brands");
    return result;
  });
}

export async function setDealStage(dealId: string, stage: string, lostReason?: string) {
  return runAction("write", async (ctx) => {
    const s = z.enum(STAGES).parse(stage);
    const deal = await prisma.deal.findFirst({ where: { id: dealId, workspaceId: ctx.workspaceId } });
    if (!deal) throw new UserError("That deal no longer exists.");
    if (deal.stage === s) return null;
    if (deal.stage === "INBOUND" && !["LOST", "CLOSED"].includes(s)) await assertCanAddDeal(ctx.workspace);
    await prisma.$transaction(async (tx) => {
      await tx.deal.update({
        where: { id: dealId },
        data: {
          stage: s,
          closedAt: s === "CLOSED" ? new Date() : null,
          lostReason: s === "LOST" ? (lostReason?.slice(0, 300) ?? null) : null,
        },
      });
      await logActivity(tx, {
        workspaceId: ctx.workspaceId,
        dealId,
        actor: actorName(ctx),
        type: "stage",
        message: `Moved from ${STAGE_LABEL[deal.stage]} to ${STAGE_LABEL[s]}${s === "LOST" && lostReason ? `: ${lostReason}` : ""}`,
      });
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/deals");
    revalidatePath(`/deals/${dealId}`);
    return null;
  });
}

export async function deleteDeal(dealId: string) {
  return runAction("write", async (ctx) => {
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, workspaceId: ctx.workspaceId },
      select: {
        id: true,
        _count: { select: { payments: true, invoices: { where: { number: { not: null } } } } },
      },
    });
    if (!deal) throw new UserError("That deal no longer exists.");
    if (deal._count.payments > 0 || deal._count.invoices > 0) {
      throw new UserError(
        "This deal has issued invoices or payments, which your books need to keep. Mark it Lost or Closed instead.",
      );
    }
    const files = await prisma.attachment.findMany({ where: { dealId, workspaceId: ctx.workspaceId }, select: { path: true } });
    await prisma.$transaction([
      prisma.invoice.deleteMany({ where: { dealId, number: null } }),
      prisma.deal.delete({ where: { id: dealId } }),
    ]);
    // The rows went with the deal; remove the stored files too so nothing is left orphaned.
    if (files.length && features.storage()) await removeObjects(files.map((f) => f.path)).catch(() => {});
    await touchReminders(ctx.workspaceId);
    revalidatePath("/deals");
    return null;
  });
}

// ---------------------------------------------------------------- deliverables

export async function addDeliverable(dealId: string, raw: z.input<typeof deliverableInput>) {
  return runAction("write", async (ctx) => {
    const v = deliverableInput.parse(raw);
    const deal = await prisma.deal.findFirst({ where: { id: dealId, workspaceId: ctx.workspaceId }, select: { id: true } });
    if (!deal) throw new UserError("That deal no longer exists.");
    const count = await prisma.deliverable.count({ where: { dealId } });
    await prisma.$transaction(async (tx) => {
      await tx.deliverable.create({
        data: {
          workspaceId: ctx.workspaceId,
          dealId,
          type: v.type,
          platform: v.platform,
          quantity: v.quantity,
          title: v.title,
          draftDueOn: v.draftDueOn ? isoToDate(v.draftDueOn) : null,
          goLiveOn: v.goLiveOn ? isoToDate(v.goLiveOn) : null,
          sortOrder: count,
        },
      });
      await logActivity(tx, {
        workspaceId: ctx.workspaceId,
        dealId,
        actor: actorName(ctx),
        type: "deliverable",
        message: `Added ${deliverableLabel(v)}`,
      });
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath(`/deals/${dealId}`);
    return null;
  });
}

const deliverablePatch = z.object({
  type: z.enum(DELIVERABLE_TYPES).optional(),
  platform: z.enum(PLATFORMS).optional(),
  quantity: z.number().int().min(1).max(99).optional(),
  title: optText(120).optional(),
  status: z.enum(DELIVERABLE_STATUSES).optional(),
  draftDueOn: optIsoDate.optional(),
  submittedOn: optIsoDate.optional(),
  approvedOn: optIsoDate.optional(),
  goLiveOn: optIsoDate.optional(),
  wentLiveOn: optIsoDate.optional(),
  liveUrl: optHttpUrl.optional(),
  notes: optText(2000).optional(),
});

export async function updateDeliverable(deliverableId: string, raw: z.input<typeof deliverablePatch>) {
  return runAction("write", async (ctx) => {
    const v = deliverablePatch.parse(raw);
    const prev = await prisma.deliverable.findFirst({ where: { id: deliverableId, workspaceId: ctx.workspaceId } });
    if (!prev) throw new UserError("That deliverable no longer exists.");
    const today = todayISO();
    const date = (x: string | null | undefined) => (x === undefined ? undefined : x ? isoToDate(x) : null);

    const data: Record<string, unknown> = {
      type: v.type,
      platform: v.platform,
      quantity: v.quantity,
      title: v.title,
      status: v.status,
      draftDueOn: date(v.draftDueOn),
      submittedOn: date(v.submittedOn),
      approvedOn: date(v.approvedOn),
      goLiveOn: date(v.goLiveOn),
      wentLiveOn: date(v.wentLiveOn),
      liveUrl: v.liveUrl,
      notes: v.notes,
    };
    // Status changes stamp their own dates unless the caller set them.
    if (v.status && v.status !== prev.status) {
      if (v.status === "SUBMITTED" && v.submittedOn === undefined) data.submittedOn = isoToDate(today);
      if (v.status === "APPROVED" && v.approvedOn === undefined) data.approvedOn = isoToDate(today);
      if (v.status === "LIVE" && v.wentLiveOn === undefined && !prev.wentLiveOn) data.wentLiveOn = isoToDate(today);
    }
    for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];

    await prisma.$transaction(async (tx) => {
      await tx.deliverable.update({ where: { id: deliverableId }, data });
      if (v.status && v.status !== prev.status) {
        await logActivity(tx, {
          workspaceId: ctx.workspaceId,
          dealId: prev.dealId,
          actor: actorName(ctx),
          type: "deliverable",
          message: `${deliverableLabel({ ...prev, ...(v.type ? { type: v.type } : {}) })}: ${DELIVERABLE_STATUS_LABEL[v.status]}`,
        });
      }
      await syncDealStage(tx, prev.dealId, actorName(ctx));
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath(`/deals/${prev.dealId}`);
    return null;
  });
}

export async function deleteDeliverable(deliverableId: string) {
  return runAction("write", async (ctx) => {
    const prev = await prisma.deliverable.findFirst({ where: { id: deliverableId, workspaceId: ctx.workspaceId } });
    if (!prev) throw new UserError("That deliverable no longer exists.");
    await prisma.$transaction(async (tx) => {
      await tx.deliverable.delete({ where: { id: deliverableId } });
      await logActivity(tx, {
        workspaceId: ctx.workspaceId,
        dealId: prev.dealId,
        actor: actorName(ctx),
        type: "deliverable",
        message: `Removed ${deliverableLabel(prev)}`,
      });
      await syncDealStage(tx, prev.dealId, actorName(ctx));
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath(`/deals/${prev.dealId}`);
    return null;
  });
}

/** Defaults for the new-deal form, from workspace settings. */
export async function dealDefaults() {
  return runAction("read", async (ctx) => {
    const ws = ctx.workspace;
    return {
      agencyFeeBps: ws.defaultAgencyFeeBps,
      agencyFeeMode: ws.defaultAgencyMode,
      agencyName: ws.agencyName,
      tdsPreset: ws.defaultTdsPreset,
      tdsBps: ws.defaultTdsBps,
      gstBps: ws.defaultGstBps,
      paymentTermsDays: ws.defaultTermsDays,
      termsFrom: ws.defaultTermsFrom,
      bookedOn: todayISO(),
      goLiveOn: addDays(todayISO(), 14),
    };
  });
}
