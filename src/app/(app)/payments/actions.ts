"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { actorName, UserError } from "@/lib/auth";
import { isoToDate, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { PAYMENT_MODES } from "@/lib/labels";
import { id, isoDate, optText, paise } from "@/lib/validation";
import { logActivity, recomputeInvoice, syncDealStage } from "@/lib/server/deal-ops";
import { touchReminders } from "@/lib/server/notifications";

const paymentInput = z
  .object({
    id: id.optional(),
    dealId: id,
    invoiceId: id.nullish(),
    receivedOn: isoDate,
    amount: paise,
    tdsDeducted: paise,
    mode: z.enum(PAYMENT_MODES),
    reference: optText(80),
    notes: optText(1000),
  })
  .refine((p) => p.amount + p.tdsDeducted > 0, { message: "Enter the amount received or the TDS deducted", path: ["amount"] });

export type PaymentInput = z.input<typeof paymentInput>;

export async function savePayment(raw: PaymentInput) {
  return runAction("write", async (ctx) => {
    const v = paymentInput.parse(raw);
    if (v.receivedOn > todayISO()) throw new UserError("A payment can't be received in the future.");
    const deal = await prisma.deal.findFirst({
      where: { id: v.dealId, workspaceId: ctx.workspaceId },
      select: { id: true, brand: { select: { name: true } } },
    });
    if (!deal) throw new UserError("That deal no longer exists.");
    if (v.invoiceId) {
      const inv = await prisma.invoice.findFirst({
        where: { id: v.invoiceId, workspaceId: ctx.workspaceId, dealId: v.dealId, status: { in: ["ISSUED", "SENT"] } },
        select: { id: true },
      });
      if (!inv) throw new UserError("That invoice isn't open on this deal.");
    }

    const data = {
      dealId: v.dealId,
      invoiceId: v.invoiceId ?? null,
      receivedOn: isoToDate(v.receivedOn),
      amount: v.amount,
      tdsDeducted: v.tdsDeducted,
      mode: v.mode,
      reference: v.reference,
      notes: v.notes,
    };

    await prisma.$transaction(async (tx) => {
      let previousInvoice: string | null = null;
      let previousDeal: string | null = null;
      if (v.id) {
        const prev = await tx.payment.findFirst({ where: { id: v.id, workspaceId: ctx.workspaceId } });
        if (!prev) throw new UserError("That payment no longer exists.");
        previousInvoice = prev.invoiceId;
        previousDeal = prev.dealId;
        // Changing the TDS amount re-opens its confirmation.
        const tdsStatus =
          v.tdsDeducted <= 0
            ? "NONE"
            : prev.tdsDeducted === v.tdsDeducted && prev.tdsStatus !== "NONE"
              ? prev.tdsStatus
              : "PENDING";
        await tx.payment.update({ where: { id: v.id }, data: { ...data, tdsStatus } });
      } else {
        await tx.payment.create({
          data: { ...data, workspaceId: ctx.workspaceId, tdsStatus: v.tdsDeducted > 0 ? "PENDING" : "NONE" },
        });
      }
      if (v.invoiceId) await recomputeInvoice(tx, v.invoiceId);
      if (previousInvoice && previousInvoice !== v.invoiceId) await recomputeInvoice(tx, previousInvoice);
      await logActivity(tx, {
        workspaceId: ctx.workspaceId,
        dealId: v.dealId,
        actor: actorName(ctx),
        type: "payment",
        message: `${v.id ? "Updated payment" : "Payment received"}: ${formatINR(v.amount)} credited${
          v.tdsDeducted ? `, ${formatINR(v.tdsDeducted)} TDS deducted` : ""
        }`,
      });
      await syncDealStage(tx, v.dealId, actorName(ctx));
      if (previousDeal && previousDeal !== v.dealId) await syncDealStage(tx, previousDeal, actorName(ctx));
    });

    await touchReminders(ctx.workspaceId);
    revalidatePath("/payments");
    revalidatePath(`/deals/${v.dealId}`);
    if (v.invoiceId) revalidatePath(`/invoices/${v.invoiceId}`);
    return null;
  });
}

export async function deletePayment(paymentId: string) {
  return runAction("write", async (ctx) => {
    const p = await prisma.payment.findFirst({ where: { id: paymentId, workspaceId: ctx.workspaceId } });
    if (!p) throw new UserError("That payment no longer exists.");
    await prisma.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id: paymentId } });
      if (p.invoiceId) await recomputeInvoice(tx, p.invoiceId);
      await logActivity(tx, {
        workspaceId: ctx.workspaceId,
        dealId: p.dealId,
        actor: actorName(ctx),
        type: "payment",
        message: `Removed a payment of ${formatINR(p.amount)}`,
      });
      await syncDealStage(tx, p.dealId, actorName(ctx));
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/payments");
    revalidatePath(`/deals/${p.dealId}`);
    return null;
  });
}

/** TDS reconciliation against Form 168 (formerly 26AS). Accountants can do this. */
export async function setTdsStatus(paymentId: string, status: "PENDING" | "CONFIRMED" | "MISMATCH", certificate?: boolean) {
  return runAction("tax", async (ctx) => {
    const s = z.enum(["PENDING", "CONFIRMED", "MISMATCH"]).parse(status);
    const p = await prisma.payment.findFirst({ where: { id: paymentId, workspaceId: ctx.workspaceId } });
    if (!p) throw new UserError("That payment no longer exists.");
    if (p.tdsDeducted <= 0) throw new UserError("No TDS was deducted on this payment.");
    await prisma.payment.update({
      where: { id: paymentId },
      data: {
        tdsStatus: s,
        tdsConfirmedOn: s === "CONFIRMED" ? (p.tdsConfirmedOn ?? isoToDate(todayISO())) : null,
        ...(certificate === undefined ? {} : { tdsCertificate: certificate }),
      },
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/tax");
    return null;
  });
}
