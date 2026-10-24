import "server-only";
import type { Workspace } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDays, dateToISO, todayISO } from "@/lib/dates";
import { computeBreakdown } from "@/lib/finance";
import { deliverableLabel } from "@/lib/labels";
import type { InvoiceFormValues } from "@/app/(app)/invoices/invoice-form";

/** A sensible first draft of an invoice for a deal: remaining value, terms, deliverables. */
export async function prefillFromDeal(ws: Workspace, dealId: string): Promise<InvoiceFormValues | null> {
  const deal = await prisma.deal.findFirst({
    where: { id: dealId, workspaceId: ws.id },
    include: {
      deliverables: { orderBy: { sortOrder: "asc" } },
      invoices: { where: { status: { not: "CANCELLED" } }, select: { taxable: true } },
    },
  });
  if (!deal) return null;
  const b = computeBreakdown({
    amount: deal.amount,
    agencyFeeBps: deal.agencyFeeBps,
    agencyFeeMode: deal.agencyFeeMode,
    tdsBps: deal.tdsBps,
    gstBps: deal.gstBps,
    supplyType: deal.supplyType,
  });
  const invoicedTaxable = deal.invoices.reduce((s, i) => s + i.taxable, 0);
  const remaining = Math.max(0, b.taxable - invoicedTaxable);
  const today = todayISO();

  // Due date: terms from go-live use the last live date; never before today + 7.
  const liveDates = deal.deliverables
    .map((d) => dateToISO(d.wentLiveOn ?? d.goLiveOn))
    .filter((x): x is string => Boolean(x))
    .sort();
  const base =
    deal.termsFrom === "GO_LIVE" ? liveDates[liveDates.length - 1] ?? dateToISO(deal.goLiveOn) ?? today : today;
  let dueOn = addDays(base, deal.paymentTermsDays);
  let dueHint =
    deal.termsFrom === "GO_LIVE"
      ? `${deal.paymentTermsDays} days from go-live${liveDates.length ? "" : " (expected)"}`
      : `${deal.paymentTermsDays} days from the invoice date`;
  if (dueOn < addDays(today, 7)) {
    dueOn = addDays(today, 7);
    dueHint = "Terms already ran out, so a week from today";
  }

  const summary = deal.deliverables.length ? ` (${deal.deliverables.map((d) => deliverableLabel(d)).join(", ")})` : "";
  return {
    dealId: deal.id,
    dealTitle: deal.title,
    brandId: deal.billToId ?? deal.brandId,
    issueOn: today,
    dueOn,
    dueHint,
    supplyType: "AUTO",
    gstBps: deal.gstBps,
    tdsBps: deal.tdsBps,
    items: [
      {
        key: 1,
        description: `Brand collaboration: ${deal.title}${summary}`.slice(0, 500),
        sac: ws.sacCode,
        quantity: 1,
        rate: remaining > 0 ? remaining : b.taxable,
      },
    ],
    notes: ws.invoiceNotes ?? "Thank you for the collaboration. Kindly share the TDS certificate (Form 16A) once deposited.",
  };
}
