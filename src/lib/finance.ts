// The money math of a brand deal. Pure functions, unit-tested against the
// numbers in the reel this product started from (see PLAN.md §4.1).

import { applyBps } from "@/lib/money";
import type { SupplyType } from "@/lib/gst";

export type AgencyFeeMode = "DEDUCTED" | "PAID_BY_ME";

export interface DealTerms {
  /** Locked deal value excl. GST, paise. */
  amount: number;
  agencyFeeBps: number;
  agencyFeeMode: AgencyFeeMode;
  tdsBps: number;
  gstBps: number;
  supplyType: SupplyType;
}

export interface Breakdown {
  amount: number;
  agencyFee: number;
  /** The value you invoice, excl. GST. */
  taxable: number;
  tds: number;
  cgst: number;
  sgst: number;
  igst: number;
  gst: number;
  invoiceTotal: number;
  /** What should land in the bank: invoice total minus TDS. */
  bankCredit: number;
  /** Your earnings before income tax, excl. GST. */
  netReceivable: number;
  /** In PAID_BY_ME mode the agency fee leaves your account separately. */
  agencyPaidSeparately: boolean;
}

export function gstSplit(
  taxable: number,
  gstBps: number,
  supply: SupplyType,
): { cgst: number; sgst: number; igst: number; gst: number } {
  if (supply === "NONE" || supply === "EXPORT" || gstBps <= 0) {
    return { cgst: 0, sgst: 0, igst: 0, gst: 0 };
  }
  if (supply === "INTER") {
    const igst = applyBps(taxable, gstBps);
    return { cgst: 0, sgst: 0, igst, gst: igst };
  }
  // Same state: half each. Rounding each half keeps CGST = SGST exactly.
  const half = applyBps(taxable, gstBps / 2);
  return { cgst: half, sgst: half, igst: 0, gst: half * 2 };
}

export function computeBreakdown(t: DealTerms): Breakdown {
  const amount = Math.max(0, Math.round(t.amount));
  const agencyFee = applyBps(amount, Math.max(0, t.agencyFeeBps));
  const deducted = t.agencyFeeMode === "DEDUCTED";
  const taxable = deducted ? amount - agencyFee : amount;
  // TDS is computed on the value excluding GST when GST is shown separately.
  const tds = applyBps(taxable, Math.max(0, t.tdsBps));
  const split = gstSplit(taxable, t.gstBps, t.supplyType);
  const invoiceTotal = taxable + split.gst;
  return {
    amount,
    agencyFee,
    taxable,
    tds,
    ...split,
    invoiceTotal,
    bankCredit: invoiceTotal - tds,
    netReceivable: taxable - tds - (deducted ? 0 : agencyFee),
    agencyPaidSeparately: !deducted && agencyFee > 0,
  };
}

/** Totals for an invoice built from line items. */
export function invoiceTotals(
  taxable: number,
  gstBps: number,
  supply: SupplyType,
  tdsBps: number,
) {
  const split = gstSplit(taxable, gstBps, supply);
  const total = taxable + split.gst;
  const tdsExpected = applyBps(taxable, Math.max(0, tdsBps));
  return { ...split, total, tdsExpected, bankCredit: total - tdsExpected };
}

// ---- TDS presets. The Income-tax Act 2025 moved TDS into s.393; the old
// section numbers are kept in the hints because that's what brands still say.

export interface TdsPreset {
  id: string;
  label: string;
  bps: number | null;
  hint: string;
}

export const TDS_PRESETS: TdsPreset[] = [
  { id: "PROFESSIONAL_10", label: "Professional fees · 10%", bps: 1000, hint: "s.393, formerly 194J. Most common for creators." },
  { id: "TECHNICAL_2", label: "Technical services · 2%", bps: 200, hint: "s.393, formerly 194J (technical)." },
  { id: "CONTRACT_1", label: "Contract work, individual · 1%", bps: 100, hint: "s.393, formerly 194C, when you're an individual or HUF." },
  { id: "CONTRACT_2", label: "Contract work, company or firm · 2%", bps: 200, hint: "s.393, formerly 194C, when you bill as a company or firm." },
  { id: "COMMISSION_2", label: "Commission · 2%", bps: 200, hint: "s.393, formerly 194H." },
  { id: "BARTER_10", label: "Barter or perquisite · 10%", bps: 1000, hint: "s.393, formerly 194R, on the value of free products." },
  { id: "NONE", label: "No TDS", bps: 0, hint: "Foreign brands, or payments under the threshold." },
  { id: "CUSTOM", label: "Custom rate", bps: null, hint: "Whatever the brand actually deducts." },
];

export function tdsPreset(id: string | null | undefined): TdsPreset {
  return TDS_PRESETS.find((p) => p.id === id) ?? TDS_PRESETS[TDS_PRESETS.length - 1];
}

/** Bps for a preset, falling back to the stored custom value. */
export function tdsBpsFor(presetId: string, customBps: number): number {
  const p = tdsPreset(presetId);
  return p.bps ?? Math.max(0, Math.min(10_000, customBps));
}
