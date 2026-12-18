import Link from "next/link";
import { Money } from "@/components/bits";
import { APP_NAME } from "@/lib/brand";
import { prisma } from "@/lib/prisma";
import { currentFY, fyRange } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

const LAKH = 1_00_000_00; // ₹1 lakh in paise
/** Services threshold for compulsory GST registration. */
const LIMIT = 20 * LAKH;
/** Manipur, Mizoram, Nagaland and Tripura register from ₹10 lakh. */
const SPECIAL_STATES = new Set(["13", "14", "15", "16"]);
const SPECIAL_LIMIT = 10 * LAKH;
/** The meter turns marigold at 75% of the limit: ₹15 lakh, or ₹7.5 lakh in special category states. */
const WARN_SHARE = 0.75;

const BOOKED_STAGES = ["CONFIRMED", "IN_PRODUCTION", "DELIVERED", "CLOSED"] as const;
const LIVE_INVOICE = ["ISSUED", "SENT"] as const;

function lakh(paise: number): string {
  return `₹${Number((paise / LAKH).toFixed(2))} lakh`;
}

export interface Turnover {
  invoiced: number;
  uninvoiced: number;
  barter: number;
  total: number;
}

/**
 * This FY's turnover for the GST threshold: invoices issued in the year, plus
 * deals booked in the year that aren't invoiced yet (barter at market value).
 */
export async function fyTurnover(workspaceId: string, fy: string): Promise<Turnover> {
  const range = fyRange(fy);
  const inFy = { gte: new Date(`${range.start}T00:00:00Z`), lte: new Date(`${range.end}T00:00:00Z`) };
  const [invoices, deals] = await Promise.all([
    prisma.invoice.findMany({
      where: { workspaceId, status: { in: [...LIVE_INVOICE] }, issueOn: inFy },
      select: { taxable: true },
    }),
    prisma.deal.findMany({
      where: { workspaceId, bookedOn: inFy, stage: { in: [...BOOKED_STAGES] } },
      select: {
        amount: true,
        isBarter: true,
        invoices: { where: { status: { in: [...LIVE_INVOICE] } }, select: { taxable: true } },
      },
    }),
  ]);
  const invoiced = invoices.reduce((s, i) => s + i.taxable, 0);
  let uninvoiced = 0;
  let barter = 0;
  for (const d of deals) {
    const rest = Math.max(0, d.amount - d.invoices.reduce((s, i) => s + i.taxable, 0));
    uninvoiced += rest;
    if (d.isBarter) barter += rest;
  }
  return { invoiced, uninvoiced, barter, total: invoiced + uninvoiced };
}

/** A calm meter of this year's turnover against the GST registration limit. Only for unregistered creators. */
export async function GstThresholdMeter({
  workspaceId,
  fy,
  stateCode,
}: {
  workspaceId: string;
  fy: string;
  stateCode: string | null;
}) {
  const t = await fyTurnover(workspaceId, fy);
  const special = stateCode ? SPECIAL_STATES.has(stateCode) : false;
  const limit = special ? SPECIAL_LIMIT : LIMIT;
  const warnAt = Math.round(limit * WARN_SHARE);
  const state = t.total > limit ? "over" : t.total >= warnAt ? "near" : "calm";
  const share = Math.min(1, t.total / limit);
  const thisYear = fy === currentFY();

  const parts = [
    t.invoiced ? `${formatINR(t.invoiced)} invoiced` : null,
    t.uninvoiced ? `${formatINR(t.uninvoiced)} booked, not invoiced yet` : null,
    t.barter ? `includes ${formatINR(t.barter)} of barter` : null,
  ].filter(Boolean);

  return (
    <section className="bg-card rounded-2xl border p-4 sm:p-5" aria-labelledby="gst-meter-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="gst-meter-title" className="label-caps">
          GST registration limit · FY {fy}
        </h2>
        <Link href="/settings/business" className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-2">
          Already registered? Update in Settings
        </Link>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <Money paise={t.total} className="text-2xl font-medium" />
        <span className="text-muted-foreground text-sm">of {lakh(limit)}</span>
      </div>
      <div
        role="meter"
        aria-label="Turnover against the GST registration limit"
        aria-valuemin={0}
        aria-valuemax={limit / 100}
        aria-valuenow={Math.min(t.total, limit) / 100}
        aria-valuetext={`${formatINR(t.total)} of ${lakh(limit)}`}
        className="bg-muted relative mt-3 h-2.5 overflow-hidden rounded-full"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            state === "over" ? "bg-late" : state === "near" ? "bg-due" : "bg-foreground/70",
          )}
          style={{ width: `${Math.max(share * 100, t.total > 0 ? 1.5 : 0)}%` }}
        />
        <span
          aria-hidden
          className="bg-foreground/25 absolute inset-y-0 w-px"
          style={{ left: `${WARN_SHARE * 100}%` }}
        />
      </div>
      <div className="text-muted-foreground mt-1.5 flex justify-between text-[0.6875rem]">
        <span>{parts.length ? parts.join(" · ") : thisYear ? "Nothing booked yet this year." : "Nothing booked that year."}</span>
        <span className="figure max-sm:hidden">{lakh(warnAt)} heads-up</span>
      </div>
      <p
        className={cn(
          "mt-3 text-sm leading-relaxed",
          state === "over" ? "text-late-ink" : state === "near" ? "text-due-ink" : "text-muted-foreground",
        )}
      >
        {state === "over"
          ? `You've crossed ${lakh(limit)} this year, so GST registration is now mandatory. Apply within 30 days of crossing it, then switch GST on in Settings so your invoices charge it.`
          : state === "near"
            ? `You're ${formatINR(limit - t.total)} away from ${lakh(limit)}. Talk to your CA about registering now: once you cross it, you have 30 days to apply.`
            : `${formatINR(limit - t.total)} to go. No GST registration needed until your turnover crosses ${lakh(limit)}${thisYear ? " this year" : ""}.`}
      </p>
      <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
        Registration becomes mandatory once your income from services crosses ₹20 lakh in a financial year (₹10 lakh in
        Manipur, Mizoram, Nagaland and Tripura). This counts invoices raised and deals booked here, with barter at market
        value. Income you earn outside {APP_NAME} counts towards the limit too.
      </p>
    </section>
  );
}
