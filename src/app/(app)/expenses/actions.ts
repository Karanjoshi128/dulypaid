"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { UserError } from "@/lib/auth";
import { isoToDate, todayISO } from "@/lib/dates";
import { EXPENSE_CATEGORIES } from "@/lib/labels";
import { id, isoDate, optText, paise, reqText } from "@/lib/validation";

const expenseInput = z
  .object({
    id: id.optional(),
    spentOn: isoDate,
    category: z.enum(EXPENSE_CATEGORIES),
    vendor: reqText(120, "Vendor"),
    description: optText(300),
    amount: paise.refine((v) => v > 0, "Enter the amount"),
    gstAmount: paise,
    dealId: id.nullish(),
  })
  .refine((v) => v.gstAmount < v.amount, { message: "GST can't be more than the total", path: ["gstAmount"] });

export type ExpenseInput = z.input<typeof expenseInput>;

export async function saveExpense(raw: ExpenseInput) {
  return runAction("write", async (ctx) => {
    const v = expenseInput.parse(raw);
    if (v.spentOn > todayISO()) throw new UserError("Expenses can't be dated in the future.");
    if (v.dealId) {
      const ok = await prisma.deal.findFirst({ where: { id: v.dealId, workspaceId: ctx.workspaceId }, select: { id: true } });
      if (!ok) throw new UserError("That deal no longer exists.");
    }
    const data = {
      spentOn: isoToDate(v.spentOn),
      category: v.category,
      vendor: v.vendor,
      description: v.description,
      amount: v.amount,
      gstAmount: v.gstAmount,
      dealId: v.dealId ?? null,
    };
    if (v.id) {
      const res = await prisma.expense.updateMany({ where: { id: v.id, workspaceId: ctx.workspaceId }, data });
      if (!res.count) throw new UserError("That expense no longer exists.");
    } else {
      await prisma.expense.create({ data: { ...data, workspaceId: ctx.workspaceId } });
    }
    revalidatePath("/expenses");
    if (v.dealId) revalidatePath(`/deals/${v.dealId}`);
    return null;
  });
}

export async function deleteExpense(expenseId: string) {
  return runAction("write", async (ctx) => {
    await prisma.expense.deleteMany({ where: { id: expenseId, workspaceId: ctx.workspaceId } });
    revalidatePath("/expenses");
    return null;
  });
}
