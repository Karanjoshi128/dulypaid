"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { UserError } from "@/lib/auth";
import { isoToDate, todayISO } from "@/lib/dates";
import { isValidFY } from "@/lib/dates";
import { isoDate, optText, paise } from "@/lib/validation";
import { touchReminders } from "@/lib/server/notifications";

const filingInput = z.object({
  kind: z.enum(["GSTR1", "GSTR3B", "GST_PMT06", "ADVANCE_TAX", "ITR"]),
  period: z.string().min(4).max(20),
  dueOn: isoDate,
  filedOn: isoDate,
  reference: optText(60),
  amount: paise.nullish(),
  notes: optText(500),
});

export type FilingInput = z.input<typeof filingInput>;

export async function markFiled(raw: FilingInput) {
  return runAction("tax", async (ctx) => {
    const v = filingInput.parse(raw);
    if (v.filedOn > todayISO()) throw new UserError("The filing date can't be in the future.");
    const data = {
      dueOn: isoToDate(v.dueOn),
      filedOn: isoToDate(v.filedOn),
      reference: v.reference,
      amount: v.amount ?? null,
      notes: v.notes,
    };
    await prisma.taxFiling.upsert({
      where: { workspaceId_kind_period: { workspaceId: ctx.workspaceId, kind: v.kind, period: v.period } },
      update: data,
      create: { ...data, workspaceId: ctx.workspaceId, kind: v.kind, period: v.period },
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/tax");
    revalidatePath("/reminders");
    return null;
  });
}

export async function unmarkFiled(kind: string, period: string) {
  return runAction("tax", async (ctx) => {
    const k = filingInput.shape.kind.parse(kind);
    await prisma.taxFiling.deleteMany({ where: { workspaceId: ctx.workspaceId, kind: k, period } });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/tax");
    revalidatePath("/reminders");
    return null;
  });
}

export async function saveFyPlan(fy: string, estimatedTax: number, presumptive: boolean) {
  return runAction("tax", async (ctx) => {
    if (!isValidFY(fy)) throw new UserError("Pick a financial year.");
    const est = paise.parse(estimatedTax);
    await prisma.fyPlan.upsert({
      where: { workspaceId_fy: { workspaceId: ctx.workspaceId, fy } },
      update: { estimatedTax: est, presumptive },
      create: { workspaceId: ctx.workspaceId, fy, estimatedTax: est, presumptive },
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/tax");
    return null;
  });
}
