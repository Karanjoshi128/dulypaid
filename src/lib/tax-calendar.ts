// Statutory deadlines for a creator's financial year (PLAN.md §4.4).
// These are the standard dates. The government sometimes extends a deadline by
// notification; the UI says so and lets the user mark anything as filed.

import { addDays, fyOf, fyQuarter, fyStartYear, formatMonth } from "@/lib/dates";
import { qrmpCategory } from "@/lib/gst";

export type TaxKind = "GSTR1" | "GSTR3B" | "GST_PMT06" | "ADVANCE_TAX" | "ITR";

export interface Deadline {
  kind: TaxKind;
  period: string;
  title: string;
  detail: string;
  dueOn: string;
  /** Cumulative share of advance tax due by this instalment, in bps. */
  cumulativeBps?: number;
}

export interface TaxSettings {
  gstRegistered: boolean;
  gstFrequency: "MONTHLY" | "QUARTERLY";
  stateCode: string | null;
  gstStateCategory: string | null;
  trackAdvanceTax: boolean;
  presumptive: boolean;
  /** "MM-DD" */
  itrDueOn: string;
  /**
   * The day the workspace joined. deadlinesBetween() skips anything due
   * before it, so a new creator isn't told they're late on dates that passed
   * before they signed up. deadlinesForFY() still lists the whole year.
   */
  trackFrom?: string | null;
}

/** Payments (advance tax, PMT-06) are paid; returns are filed. */
export function isPaymentKind(kind: TaxKind): boolean {
  return kind === "ADVANCE_TAX" || kind === "GST_PMT06";
}

export const TAX_KIND_LABEL: Record<TaxKind, string> = {
  GSTR1: "GSTR-1",
  GSTR3B: "GSTR-3B",
  GST_PMT06: "GST payment (PMT-06)",
  ADVANCE_TAX: "Advance tax",
  ITR: "Income tax return",
};

function ymd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The month after "YYYY-MM", on a given day. */
function nextMonthOn(monthKey: string, day: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  return m === 12 ? ymd(y + 1, 1, day) : ymd(y, m + 1, day);
}

const QUARTERS: { q: 1 | 2 | 3 | 4; months: [number, number, number]; label: string }[] = [
  { q: 1, months: [4, 5, 6], label: "Apr-Jun" },
  { q: 2, months: [7, 8, 9], label: "Jul-Sep" },
  { q: 3, months: [10, 11, 12], label: "Oct-Dec" },
  { q: 4, months: [1, 2, 3], label: "Jan-Mar" },
];

export function deadlinesForFY(fy: string, s: TaxSettings): Deadline[] {
  const y = fyStartYear(fy);
  const out: Deadline[] = [];

  if (s.gstRegistered) {
    if (s.gstFrequency === "MONTHLY") {
      for (let i = 0; i < 12; i++) {
        const month = ((3 + i) % 12) + 1;
        const key = `${i < 9 ? y : y + 1}-${String(month).padStart(2, "0")}`;
        const name = formatMonth(key);
        out.push({
          kind: "GSTR1",
          period: key,
          title: `GSTR-1 for ${name}`,
          detail: "Outward supplies: every invoice you raised that month.",
          dueOn: nextMonthOn(key, 11),
        });
        out.push({
          kind: "GSTR3B",
          period: key,
          title: `GSTR-3B for ${name}`,
          detail: "Summary return. Pay the month's GST with it.",
          dueOn: nextMonthOn(key, 20),
        });
      }
    } else {
      const day3b = (s.gstStateCategory === "X" || s.gstStateCategory === "Y"
        ? s.gstStateCategory
        : qrmpCategory(s.stateCode)) === "X" ? 22 : 24;
      for (const q of QUARTERS) {
        const qYear = q.q === 4 ? y + 1 : y;
        const period = `${fy}-Q${q.q}`;
        const lastMonth = `${qYear}-${String(q.months[2]).padStart(2, "0")}`;
        const label = `${q.label} ${qYear}`;
        out.push({
          kind: "GSTR1",
          period,
          title: `GSTR-1 for ${label}`,
          detail: "Quarterly outward supplies (QRMP).",
          dueOn: nextMonthOn(lastMonth, 13),
        });
        out.push({
          kind: "GSTR3B",
          period,
          title: `GSTR-3B for ${label}`,
          detail: `Quarterly summary return, due the ${day3b}th for your state.`,
          dueOn: nextMonthOn(lastMonth, day3b),
        });
        for (const m of q.months.slice(0, 2)) {
          const key = `${qYear}-${String(m).padStart(2, "0")}`;
          out.push({
            kind: "GST_PMT06",
            period: key,
            title: `GST payment for ${formatMonth(key)}`,
            detail: "Monthly tax payment under QRMP, by challan PMT-06.",
            dueOn: nextMonthOn(key, 25),
          });
        }
      }
    }
  }

  if (s.trackAdvanceTax) {
    const instalments: { n: number; date: string; bps: number }[] = s.presumptive
      ? [{ n: 4, date: ymd(y + 1, 3, 15), bps: 10_000 }]
      : [
          { n: 1, date: ymd(y, 6, 15), bps: 1_500 },
          { n: 2, date: ymd(y, 9, 15), bps: 4_500 },
          { n: 3, date: ymd(y, 12, 15), bps: 7_500 },
          { n: 4, date: ymd(y + 1, 3, 15), bps: 10_000 },
        ];
    for (const i of instalments) {
      out.push({
        kind: "ADVANCE_TAX",
        period: `${fy}-I${i.n}`,
        title: s.presumptive ? "Advance tax (single instalment)" : `Advance tax instalment ${i.n} of 4`,
        detail: `At least ${i.bps / 100}% of the year's tax paid by this date.`,
        dueOn: i.date,
        cumulativeBps: i.bps,
      });
    }
  }

  const [mm, dd] = (/^\d{2}-\d{2}$/.test(s.itrDueOn) ? s.itrDueOn : "07-31").split("-").map(Number);
  out.push({
    kind: "ITR",
    period: fy,
    title: `Income tax return for ${fy}`,
    detail: "Claim the TDS brands deducted. Check Form 168 (formerly 26AS) first.",
    dueOn: ymd(y + 1, mm, dd),
  });

  return out.sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}

/**
 * The first day a TDS deduction should be visible in Form 168 (formerly
 * 26AS): the brand's quarterly TDS return deadline plus a week.
 * Returns are due 31 Jul (Q1), 31 Oct (Q2), 31 Jan (Q3), 31 May (Q4).
 */
export function tdsVisibleFrom(paidOn: string): string {
  const q = fyQuarter(paidOn);
  const y = fyStartYear(fyOf(paidOn));
  const returnDue = q === 1 ? ymd(y, 7, 31) : q === 2 ? ymd(y, 10, 31) : q === 3 ? ymd(y + 1, 1, 31) : ymd(y + 1, 5, 31);
  return addDays(returnDue, 7);
}

/** Deadlines that fall inside a FY window, for calendar views spanning two FYs. */
export function deadlinesBetween(
  from: string,
  to: string,
  s: TaxSettings,
  /** FYs where the creator uses presumptive taxation (single advance-tax instalment). */
  presumptiveFys?: string[],
): Deadline[] {
  const fys = new Set([fyOf(from), fyOf(to)]);
  // ITR for the previous FY falls in the next one.
  fys.add(fyOf(addDays(from, -366)));
  return [...fys]
    .flatMap((fy) =>
      deadlinesForFY(fy, presumptiveFys ? { ...s, presumptive: presumptiveFys.includes(fy) } : s),
    )
    .filter((d) => d.dueOn >= from && d.dueOn <= to && (!s.trackFrom || d.dueOn >= s.trackFrom))
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}

