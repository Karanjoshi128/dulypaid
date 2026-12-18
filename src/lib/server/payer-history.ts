import "server-only";
import { prisma } from "@/lib/prisma";
import { dateToISO, diffDays, instantToISO, todayISO } from "@/lib/dates";
import { SETTLE_TOLERANCE } from "@/lib/status";

// How a brand (the bill-to party on an invoice) has actually paid this
// workspace in the past. Built only from this workspace's own invoices and
// payments. An invoice counts once it is fully settled; the day it settled is
// the day of the payment that brought received + TDS up to the total.

export interface PayerInvoiceInput {
  total: number;
  issueOn: string;
  dueOn: string | null;
  /** Fallback when the payments don't reach the total (e.g. an old record). */
  paidAt?: string | null;
  payments: { receivedOn: string; amount: number; tdsDeducted: number }[];
}

export interface PayerHistory {
  brandId: string;
  /** Settled invoices the figures are based on. Always ≥ 1. */
  invoices: number;
  /** Median days from invoice date to full payment. */
  medianDays: number;
  /** Settled invoices that had a due date. The on-time denominator. */
  withDue: number;
  /** Of those, how many were settled on or before the due date. */
  onTime: number;
  /** Median days past the due date (negative = early); null without due dates. */
  medianVsDue: number | null;
  /** Fewer than 3 settled invoices: a hint, not a pattern. */
  lowSample: boolean;
  /** Issued invoices still open today, and how many of them are past due. */
  open: number;
  overdueNow: number;
  lastPaidOn: string;
}

export const LOW_SAMPLE_BELOW = 3;

/** The day an invoice was fully settled, or null while money is still owed. */
export function settledOn(inv: PayerInvoiceInput): string | null {
  const sorted = [...inv.payments].sort((a, b) => (a.receivedOn < b.receivedOn ? -1 : a.receivedOn > b.receivedOn ? 1 : 0));
  let sum = 0;
  for (const p of sorted) {
    sum += p.amount + p.tdsDeducted;
    if (inv.total - sum <= SETTLE_TOLERANCE) return p.receivedOn;
  }
  return inv.paidAt ?? null;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/** Pure: one brand's history from its issued invoices. Null until one is settled. */
export function summarisePayer(brandId: string, invoices: PayerInvoiceInput[], today: string): PayerHistory | null {
  const days: number[] = [];
  const vsDue: number[] = [];
  let onTime = 0;
  let open = 0;
  let overdueNow = 0;
  let lastPaidOn = "";
  for (const inv of invoices) {
    const paidOn = settledOn(inv);
    if (!paidOn) {
      open++;
      if (inv.dueOn && inv.dueOn < today) overdueNow++;
      continue;
    }
    // A payment before the invoice date (an advance) counts as day 0.
    days.push(Math.max(0, diffDays(paidOn, inv.issueOn)));
    if (inv.dueOn) {
      const late = diffDays(paidOn, inv.dueOn);
      vsDue.push(late);
      if (late <= 0) onTime++;
    }
    if (paidOn > lastPaidOn) lastPaidOn = paidOn;
  }
  if (days.length === 0) return null;
  return {
    brandId,
    invoices: days.length,
    medianDays: median(days),
    withDue: vsDue.length,
    onTime,
    medianVsDue: vsDue.length ? median(vsDue) : null,
    lowSample: days.length < LOW_SAMPLE_BELOW,
    open,
    overdueNow,
    lastPaidOn,
  };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Copy for the history, shared by the brand list, brand page and deal page. */
export function describePayer(h: PayerHistory): {
  /** "Usually pays 52 days after the invoice" / "Paid 52 days after the invoice" */
  headline: string;
  /** "2 of 3 on time"; with one invoice "on time" or "9 days late"; null without due dates. */
  onTime: string | null;
  /** "Based on 1 invoice" */
  basis: string;
  /** "52d · 2/3 on time": for chips. */
  short: string;
} {
  const when =
    h.medianDays === 0 ? "on the invoice date" : `${plural(h.medianDays, "day")} after the invoice`;
  const headline = h.invoices === 1 ? `Paid ${when}` : `Usually pays ${when}`;
  // One invoice with a due date: say how it went instead of "0 of 1".
  const onTime =
    h.withDue === 0
      ? null
      : h.withDue === 1
        ? h.onTime === 1
          ? "on time"
          : `${plural(h.medianVsDue ?? 0, "day")} late`
        : `${h.onTime} of ${h.withDue} on time`;
  const basis = `Based on ${plural(h.invoices, "paid invoice")}`;
  const short = `${h.medianDays}d${h.withDue > 1 ? ` · ${h.onTime}/${h.withDue} on time` : onTime ? ` · ${onTime}` : ""}`;
  return { headline, onTime, basis, short };
}

/**
 * Payer history per brand for a workspace, keyed by brand id. Brands with no
 * settled invoice are absent. Pass `brandIds` to limit the query (e.g. the one
 * bill-to brand on a deal page).
 */
export async function payerHistory(
  workspaceId: string,
  brandIds?: string[],
  today: string = todayISO(),
): Promise<Map<string, PayerHistory>> {
  if (brandIds && brandIds.length === 0) return new Map();
  const rows = await prisma.invoice.findMany({
    where: {
      workspaceId,
      status: { in: ["ISSUED", "SENT"] },
      ...(brandIds ? { brandId: { in: brandIds } } : {}),
    },
    select: {
      brandId: true,
      total: true,
      issueOn: true,
      dueOn: true,
      paidAt: true,
      payments: { select: { receivedOn: true, amount: true, tdsDeducted: true } },
    },
  });
  const byBrand = new Map<string, PayerInvoiceInput[]>();
  for (const r of rows) {
    const list = byBrand.get(r.brandId) ?? [];
    list.push({
      total: r.total,
      issueOn: dateToISO(r.issueOn),
      dueOn: dateToISO(r.dueOn),
      paidAt: r.paidAt ? instantToISO(r.paidAt) : null,
      payments: r.payments.map((p) => ({ receivedOn: dateToISO(p.receivedOn), amount: p.amount, tdsDeducted: p.tdsDeducted })),
    });
    byBrand.set(r.brandId, list);
  }
  const out = new Map<string, PayerHistory>();
  for (const [brandId, list] of byBrand) {
    const h = summarisePayer(brandId, list, today);
    if (h) out.set(brandId, h);
  }
  return out;
}
