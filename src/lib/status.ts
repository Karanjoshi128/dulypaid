// Payment status of invoices and deals (PLAN.md §4.2). Pure, so the deals
// table, the reminders engine and the digest all agree.

import { addDays, diffDays } from "@/lib/dates";

export type PayStatus =
  | "NOT_INVOICED"
  | "AWAITING"
  | "DUE_SOON"
  | "OVERDUE"
  | "PARTIAL"
  | "PAID";

/** Below this many paise outstanding, an invoice counts as settled. */
export const SETTLE_TOLERANCE = 100;

export interface InvoiceMoney {
  total: number;
  /** Σ (received + TDS deducted) over its payments. */
  settled: number;
  dueOn: string | null;
}

export function outstandingOf(inv: InvoiceMoney): number {
  return Math.max(0, inv.total - inv.settled);
}

export function invoicePayStatus(
  inv: InvoiceMoney,
  today: string,
  leadDays: number,
): Exclude<PayStatus, "NOT_INVOICED"> {
  const outstanding = inv.total - inv.settled;
  if (outstanding <= SETTLE_TOLERANCE) return "PAID";
  if (inv.dueOn && inv.dueOn < today) return "OVERDUE";
  if (inv.dueOn && inv.dueOn <= addDays(today, leadDays)) return "DUE_SOON";
  if (inv.settled > 0) return "PARTIAL";
  return "AWAITING";
}

const URGENCY: Exclude<PayStatus, "NOT_INVOICED">[] = [
  "OVERDUE",
  "DUE_SOON",
  "PARTIAL",
  "AWAITING",
  "PAID",
];

/** A deal shows its most urgent invoice; with no live invoice it's not invoiced. */
export function dealPayStatus(statuses: Exclude<PayStatus, "NOT_INVOICED">[]): PayStatus {
  if (statuses.length === 0) return "NOT_INVOICED";
  for (const s of URGENCY) if (statuses.includes(s)) {
    // A mix of paid and partly-paid invoices reads as partial, not paid.
    if (s === "PAID" && statuses.some((x) => x !== "PAID")) continue;
    return s;
  }
  return "PAID";
}

/** Due date for an invoice: explicit, else issue + terms. */
export function invoiceDueOn(issueOn: string, termsDays: number): string {
  return addDays(issueOn, Math.max(0, termsDays));
}

/** For a deal with no invoice yet: when payment would fall due if terms run from go-live. */
export function expectedDueOn(
  termsFrom: "INVOICE" | "GO_LIVE",
  goLiveOn: string | null,
  termsDays: number,
): string | null {
  if (termsFrom === "GO_LIVE" && goLiveOn) return addDays(goLiveOn, termsDays);
  return null;
}

export function daysLate(dueOn: string, today: string): number {
  return Math.max(0, diffDays(today, dueOn));
}

export const PAY_STATUS_LABEL: Record<PayStatus, string> = {
  NOT_INVOICED: "Not invoiced",
  AWAITING: "Awaiting payment",
  DUE_SOON: "Due soon",
  OVERDUE: "Overdue",
  PARTIAL: "Partially paid",
  PAID: "Paid",
};
