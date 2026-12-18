// Calendar days are the unit of this app: a payment is due on a day, not at an
// instant. Inside the app a day is an ISO string "2026-10-25". In Postgres it is
// a DATE, which Prisma returns as a Date at UTC midnight. "Today" always means
// today in India, so a server running in UTC never shifts a due date.

export const TZ = "Asia/Kolkata";
const DAY_MS = 86_400_000;

const isoFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's calendar day in India, e.g. "2026-10-25". */
export function todayISO(now: Date = new Date()): string {
  return isoFmt.format(now);
}

/** The calendar day an instant falls on, in India. */
export function instantToISO(d: Date): string {
  return isoFmt.format(d);
}

export function isISODate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** For writing a @db.Date column. */
export function isoToDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** For reading a @db.Date column (UTC midnight). */
export function dateToISO(d: Date): string;
export function dateToISO(d: Date | null | undefined): string | null;
export function dateToISO(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `b` to `a` (a − b). */
export function diffDays(a: string, b: string): number {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY_MS);
}

export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function endOfMonth(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

/** "2026-10" */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

const fmtShort = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
const fmtLong = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const fmtMonth = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short", year: "numeric" });
const fmtMonthOnly = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short" });
const fmtWeekday = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short" });

/** ICU's en-IN writes "Sept"; every other month is three letters. */
const sep = (s: string) => s.replace("Sept", "Sep");

function asDate(v: string | Date): Date {
  return typeof v === "string" ? new Date(`${v}T00:00:00Z`) : v;
}

/** "24 Oct 2026" */
export function formatDay(v: string | Date | null | undefined, fallback = "-"): string {
  if (!v) return fallback;
  return sep(fmtLong.format(asDate(v)).replace(/,/g, ""));
}

/** "24 Oct" */
export function formatDayShort(v: string | Date | null | undefined, fallback = "-"): string {
  if (!v) return fallback;
  return sep(fmtShort.format(asDate(v)));
}

/** "Oct 2026" */
export function formatMonth(v: string | Date): string {
  return sep(fmtMonth.format(asDate(typeof v === "string" && v.length === 7 ? `${v}-01` : v)).replace(/,/g, ""));
}

/** "Oct" */
export function formatMonthShort(v: string): string {
  return sep(fmtMonthOnly.format(asDate(v.length === 7 ? `${v}-01` : v)));
}

export function weekdayShort(iso: string): string {
  return fmtWeekday.format(asDate(iso));
}

/** "today", "tomorrow", "in 5 days", "3 days ago". */
export function relativeDay(iso: string, today: string): string {
  const n = diffDays(iso, today);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

// ---- Indian financial year (1 April to 31 March). Since 1 April 2026 the
// Income-tax Act 2025 calls it the "tax year"; the label is the same.

/** "2026-27" for any day from 1 Apr 2026 to 31 Mar 2027. */
export function fyOf(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function currentFY(now: Date = new Date()): string {
  return fyOf(todayISO(now));
}

export function fyStartYear(fy: string): number {
  return Number(fy.slice(0, 4));
}

export function fyRange(fy: string): { start: string; end: string } {
  const y = fyStartYear(fy);
  return { start: `${y}-04-01`, end: `${y + 1}-03-31` };
}

/** "26-27": the form used inside invoice numbers. */
export function fyShort(fy: string): string {
  return fy.slice(2);
}

export function isValidFY(fy: unknown): fy is string {
  if (typeof fy !== "string" || !/^\d{4}-\d{2}$/.test(fy)) return false;
  return (Number(fy.slice(0, 4)) + 1) % 100 === Number(fy.slice(5));
}

/** FY quarter 1-4 (Q1 = Apr-Jun). */
export function fyQuarter(iso: string): 1 | 2 | 3 | 4 {
  const m = Number(iso.slice(5, 7));
  if (m >= 4 && m <= 6) return 1;
  if (m >= 7 && m <= 9) return 2;
  if (m >= 10 && m <= 12) return 3;
  return 4;
}

/** The 12 month keys of a FY, April first. */
export function fyMonths(fy: string): string[] {
  const y = fyStartYear(fy);
  return Array.from({ length: 12 }, (_, i) => {
    const m = ((3 + i) % 12) + 1;
    const year = i < 9 ? y : y + 1;
    return `${year}-${String(m).padStart(2, "0")}`;
  });
}

/** A few FYs around today, newest first, for pickers. */
export function recentFYs(count = 4, now: Date = new Date()): string[] {
  const y = fyStartYear(currentFY(now));
  return Array.from({ length: count }, (_, i) => {
    const s = y - i;
    return `${s}-${String((s + 1) % 100).padStart(2, "0")}`;
  });
}
