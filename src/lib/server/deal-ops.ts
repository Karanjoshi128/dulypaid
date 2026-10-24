import "server-only";
import type { DealStage, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SETTLE_TOLERANCE } from "@/lib/status";
import { STAGE_LABEL } from "@/lib/labels";

type Tx = Prisma.TransactionClient;

export async function logActivity(
  tx: Tx | typeof prisma,
  data: { workspaceId: string; dealId?: string | null; actor?: string | null; type: string; message: string },
) {
  await tx.activity.create({
    data: {
      workspaceId: data.workspaceId,
      dealId: data.dealId ?? null,
      actor: data.actor ?? null,
      type: data.type,
      message: data.message.slice(0, 500),
    },
  });
}

/** Re-derives an invoice's settled amount and paid date from its payments. */
export async function recomputeInvoice(tx: Tx, invoiceId: string): Promise<void> {
  // Take the invoice's row lock before reading payments: a concurrent payment
  // on the same invoice then waits, and its own sum includes this one's.
  const locked = await tx.invoice.updateMany({ where: { id: invoiceId }, data: { updatedAt: new Date() } });
  if (!locked.count) return;
  const inv = await tx.invoice.findUnique({
    where: { id: invoiceId },
    select: { total: true, paidAt: true, payments: { select: { amount: true, tdsDeducted: true } } },
  });
  if (!inv) return;
  const settled = inv.payments.reduce((s, p) => s + p.amount + p.tdsDeducted, 0);
  const paid = inv.total - settled <= SETTLE_TOLERANCE;
  await tx.invoice.update({
    where: { id: invoiceId },
    data: { settled, paidAt: paid ? (inv.paidAt ?? new Date()) : null },
  });
}

/**
 * Moves a deal along its pipeline when the facts say so:
 * work started → In production; everything live → Delivered;
 * delivered and fully paid → Closed. Never moves a deal backwards.
 */
export async function syncDealStage(tx: Tx, dealId: string, actor?: string | null): Promise<DealStage | null> {
  const deal = await tx.deal.findUnique({
    where: { id: dealId },
    select: {
      id: true,
      workspaceId: true,
      stage: true,
      deliverables: { select: { status: true } },
      invoices: { where: { status: { in: ["ISSUED", "SENT"] } }, select: { paidAt: true } },
    },
  });
  if (!deal) return null;
  const statuses = deal.deliverables.map((d) => d.status);
  const allLive = statuses.length > 0 && statuses.every((s) => s === "LIVE");
  const started = statuses.some((s) => s !== "NOT_STARTED");
  const allPaid = deal.invoices.length > 0 && deal.invoices.every((i) => i.paidAt);

  let next: DealStage | null = null;
  // A closed deal with money still owed (a payment was removed) reopens.
  if (deal.stage === "CLOSED" && deal.invoices.some((i) => !i.paidAt)) {
    next = allLive || statuses.length === 0 ? "DELIVERED" : started ? "IN_PRODUCTION" : "CONFIRMED";
  }
  if (deal.stage === "CONFIRMED" && started && !allLive) next = "IN_PRODUCTION";
  if ((deal.stage === "CONFIRMED" || deal.stage === "IN_PRODUCTION") && allLive) next = "DELIVERED";
  const effective = next ?? deal.stage;
  if ((effective === "DELIVERED" || (statuses.length === 0 && effective === "CONFIRMED")) && allPaid) {
    next = "CLOSED";
  }
  if (!next || next === deal.stage) return null;
  const reopened = deal.stage === "CLOSED";

  await tx.deal.update({
    where: { id: deal.id },
    data: { stage: next, closedAt: next === "CLOSED" ? new Date() : null },
  });
  await logActivity(tx, {
    workspaceId: deal.workspaceId,
    dealId: deal.id,
    actor,
    type: "stage",
    message: reopened ? `Reopened as ${STAGE_LABEL[next]}: money is owed again` : `Moved to ${STAGE_LABEL[next]} automatically`,
  });
  return next;
}
