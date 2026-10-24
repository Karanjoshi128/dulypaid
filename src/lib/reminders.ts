// The reminders engine (PLAN.md §4.3). Pure: give it a snapshot of the
// workspace and "today", get back the reminders that should be active. Every
// reminder has a stable key, so re-running never duplicates and read state
// survives in the Notification table.

import { addDays, diffDays, formatDay } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { msmeInterest } from "@/lib/msme";
import { invoicePayStatus, outstandingOf } from "@/lib/status";
import { tdsVisibleFrom, type Deadline } from "@/lib/tax-calendar";

export type ReminderCategory = "OVERDUE" | "PAYMENT" | "TAX" | "CAMPAIGN";
export type ReminderSeverity = "INFO" | "WARN" | "CRITICAL";

export interface Reminder {
  key: string;
  category: ReminderCategory;
  kind: string;
  severity: ReminderSeverity;
  /** Brand or filing name, shown first and bold. */
  subject: string;
  title: string;
  detail: string;
  href: string;
  dueOn: string | null;
}

export interface ReminderInput {
  today: string;
  leadDays: number;
  msme: { enabled: boolean; bankRateBps: number };
  invoices: {
    id: string;
    number: string | null;
    dealId: string | null;
    brandName: string;
    dueOn: string | null;
    total: number;
    settled: number;
  }[];
  deals: {
    id: string;
    title: string;
    brandName: string;
    stage: string;
    hasLiveInvoice: boolean;
    /** The last go-live date when every deliverable is live; null otherwise. */
    allLiveOn: string | null;
    exclusivityUntil: string | null;
  }[];
  deliverables: {
    id: string;
    dealId: string;
    brandName: string;
    label: string;
    status: string;
    draftDueOn: string | null;
    submittedOn: string | null;
    goLiveOn: string | null;
  }[];
  payments: {
    id: string;
    dealId: string;
    brandName: string;
    receivedOn: string;
    tdsDeducted: number;
    tdsStatus: string;
  }[];
  /** Unfiled statutory deadlines (filed ones already removed). */
  deadlines: Deadline[];
}

const DRAFT_WINDOW = 3;
const APPROVAL_WAIT = 3;
const RAISE_INVOICE_AFTER = 2;
const EXCLUSIVITY_WINDOW = 7;

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Lead window per deadline kind: how early it starts nagging. */
function taxWindow(kind: Deadline["kind"]): number {
  if (kind === "ADVANCE_TAX") return 15;
  if (kind === "ITR") return 30;
  return 10;
}

export function computeReminders(input: ReminderInput): Reminder[] {
  const { today, leadDays } = input;
  const out: Reminder[] = [];

  // ---- Payments
  for (const inv of input.invoices) {
    const status = invoicePayStatus(inv, today, leadDays);
    if (status === "PAID" || !inv.dueOn) continue;
    const outstanding = outstandingOf(inv);
    const ref = inv.number ? `${inv.number} · ` : "";
    const href = `/invoices/${inv.id}`;
    if (status === "OVERDUE") {
      const late = diffDays(today, inv.dueOn);
      const interest =
        input.msme.enabled
          ? msmeInterest(outstanding, inv.dueOn, today, input.msme.bankRateBps)
          : 0;
      out.push({
        key: `overdue:${inv.id}`,
        category: "OVERDUE",
        kind: "payment_overdue",
        severity: "CRITICAL",
        subject: inv.brandName,
        title: `Payment overdue by ${plural(late, "day")}`,
        detail: `${ref}${formatINR(outstanding)} outstanding · was due ${formatDay(inv.dueOn)}${
          interest >= 100 ? ` · MSME interest so far ${formatINR(Math.round(interest / 100) * 100)}` : ""
        }`,
        href,
        dueOn: inv.dueOn,
      });
    } else if (inv.dueOn <= addDays(today, leadDays)) {
      const left = diffDays(inv.dueOn, today);
      out.push({
        key: `due:${inv.id}`,
        category: "PAYMENT",
        kind: "payment_due",
        severity: "WARN",
        subject: inv.brandName,
        title: left === 0 ? "Payment due today" : `Payment due in ${plural(left, "day")}`,
        detail: `${ref}${formatINR(outstanding)} expected · due ${formatDay(inv.dueOn)}`,
        href,
        dueOn: inv.dueOn,
      });
    }
  }

  // ---- Deals: raise the invoice, exclusivity ending
  for (const d of input.deals) {
    if (d.stage === "LOST") continue;
    if (!d.hasLiveInvoice && d.allLiveOn && diffDays(today, d.allLiveOn) >= RAISE_INVOICE_AFTER) {
      out.push({
        key: `invoice:${d.id}`,
        category: "PAYMENT",
        kind: "raise_invoice",
        severity: "WARN",
        subject: d.brandName,
        title: "Content is live. Raise the invoice",
        detail: `${d.title} · everything went live by ${formatDay(d.allLiveOn)}. The payment clock starts with your invoice.`,
        href: `/deals/${d.id}`,
        dueOn: d.allLiveOn,
      });
    }
    if (d.exclusivityUntil) {
      const left = diffDays(d.exclusivityUntil, today);
      if (left >= 0 && left <= EXCLUSIVITY_WINDOW) {
        out.push({
          key: `exclusivity:${d.id}:${d.exclusivityUntil}`,
          category: "CAMPAIGN",
          kind: "exclusivity_ending",
          severity: "INFO",
          subject: d.brandName,
          title: left === 0 ? "Exclusivity ends today" : `Exclusivity ends in ${plural(left, "day")}`,
          detail: `${d.title} · you can take competing brands from ${formatDay(addDays(d.exclusivityUntil, 1))}.`,
          href: `/deals/${d.id}`,
          dueOn: d.exclusivityUntil,
        });
      }
    }
  }

  // ---- Deliverables
  for (const v of input.deliverables) {
    const href = `/deals/${v.dealId}`;
    const preDraft = v.status === "NOT_STARTED" || v.status === "DRAFTING" || v.status === "CHANGES";
    if (preDraft && v.draftDueOn) {
      const left = diffDays(v.draftDueOn, today);
      if (left <= DRAFT_WINDOW) {
        const late = left < 0;
        out.push({
          key: `draft:${v.id}`,
          category: "CAMPAIGN",
          kind: late ? "draft_late" : "draft_due",
          severity: late ? "CRITICAL" : "WARN",
          subject: v.brandName,
          title: late
            ? `Draft submission late by ${plural(-left, "day")}`
            : left === 0
              ? "Draft submission due today"
              : `Draft submission due in ${plural(left, "day")}`,
          detail: `${v.label} · due ${formatDay(v.draftDueOn)}`,
          href,
          dueOn: v.draftDueOn,
        });
      }
    }
    if (v.status === "SUBMITTED" && v.submittedOn) {
      const waited = diffDays(today, v.submittedOn);
      if (waited >= APPROVAL_WAIT) {
        out.push({
          key: `approval:${v.id}`,
          category: "CAMPAIGN",
          kind: "awaiting_approval",
          severity: "INFO",
          subject: v.brandName,
          title: "Awaiting brand approval",
          detail: `${v.label} · submitted ${plural(waited, "day")} ago. A short follow-up usually helps.`,
          href,
          dueOn: v.submittedOn,
        });
      }
    }
    if (v.status === "APPROVED" && v.goLiveOn) {
      const left = diffDays(v.goLiveOn, today);
      if (left >= 0 && left <= 1) {
        out.push({
          key: `golive:${v.id}:${v.goLiveOn}`,
          category: "CAMPAIGN",
          kind: "go_live",
          severity: "INFO",
          subject: v.brandName,
          title: left === 0 ? "Goes live today" : "Goes live tomorrow",
          detail: `${v.label} · approved and scheduled for ${formatDay(v.goLiveOn)}`,
          href,
          dueOn: v.goLiveOn,
        });
      }
    }
  }

  // ---- TDS confirmation in Form 168 (formerly 26AS)
  for (const p of input.payments) {
    if (p.tdsDeducted <= 0 || p.tdsStatus === "CONFIRMED") continue;
    const from = tdsVisibleFrom(p.receivedOn);
    if (today < from) continue;
    out.push({
      key: `tds:${p.id}`,
      category: "TAX",
      kind: p.tdsStatus === "MISMATCH" ? "tds_mismatch" : "tds_confirm",
      severity: p.tdsStatus === "MISMATCH" ? "CRITICAL" : "WARN",
      subject: p.brandName,
      title: p.tdsStatus === "MISMATCH" ? "TDS mismatch to resolve" : "TDS deposit confirmation pending",
      detail: `${formatINR(p.tdsDeducted)} deducted on ${formatDay(p.receivedOn)} · confirm it in Form 168 (formerly 26AS)`,
      href: "/tax?tab=tds",
      dueOn: from,
    });
  }

  // ---- Statutory deadlines
  for (const d of input.deadlines) {
    const left = diffDays(d.dueOn, today);
    if (left > taxWindow(d.kind)) continue;
    const late = left < 0;
    out.push({
      key: `tax:${d.kind}:${d.period}`,
      category: "TAX",
      kind: `tax_${d.kind.toLowerCase()}`,
      severity: late ? "CRITICAL" : left <= 3 ? "WARN" : "INFO",
      subject: d.title,
      title: late
        ? `Late by ${plural(-left, "day")}`
        : left === 0
          ? "Due today"
          : `Due in ${plural(left, "day")}`,
      detail: `${formatDay(d.dueOn)} · ${d.detail} Mark it filed once done.`,
      href: "/tax",
      dueOn: d.dueOn,
    });
  }

  const rank: Record<ReminderSeverity, number> = { CRITICAL: 0, WARN: 1, INFO: 2 };
  return out.sort(
    (a, b) =>
      rank[a.severity] - rank[b.severity] ||
      (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"),
  );
}

/** "8 reminders, 1 overdue": the digest subject line. */
export function digestSummary(reminders: Pick<Reminder, "category">[]): string {
  const overdue = reminders.filter((r) => r.category === "OVERDUE").length;
  return `${plural(reminders.length, "reminder")}${overdue ? `, ${overdue} overdue` : ""}`;
}
