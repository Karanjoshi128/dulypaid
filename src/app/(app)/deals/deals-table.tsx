import Link from "next/link";
import { BrandMonogram, Money, PayStatusPill, StagePill } from "@/components/bits";
import { PlatformIcon } from "@/components/platform-icons";
import { formatDay, formatDayShort } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import type { DealRow } from "@/lib/server/deals";
import { cn } from "@/lib/utils";

/** One pill per deal: payment status once invoiced, the deal stage before that. */
function DealStatus({ r }: { r: DealRow }) {
  return r.payStatus === "NOT_INVOICED" || r.stage === "LOST" ? (
    <StagePill stage={r.stage} />
  ) : (
    <PayStatusPill status={r.payStatus} daysLate={r.daysLate} />
  );
}

/**
 * A short note under the bank figure. "Still to come" is on the same basis as
 * "Lands in bank" (after TDS), so the two numbers can be compared.
 */
function bankNote(r: DealRow): { text: string; tone?: "late" | "paid" } {
  if (r.payStatus === "PAID") return { text: "all received", tone: "paid" };
  const toCome = Math.max(0, r.breakdown.bankCredit - r.received);
  const tone = r.payStatus === "OVERDUE" ? ("late" as const) : undefined;
  if (r.received > 0 && toCome > 0) return { text: `${formatINR(toCome)} still to come`, tone };
  if (r.outstanding > 0) return { text: r.payStatus === "OVERDUE" ? "overdue" : "invoiced, not paid yet", tone };
  return { text: r.isBarter ? "barter" : "expected" };
}

/** The next date that matters: payment due, or go-live before there's an invoice. */
function nextDate(r: DealRow): { on: string; label: string; late: boolean } | null {
  if (r.payStatus === "PAID" || r.stage === "LOST") return null;
  if (r.dueOn) {
    if (r.payStatus === "OVERDUE") return { on: r.dueOn, label: `overdue by ${r.daysLate} day${r.daysLate === 1 ? "" : "s"}`, late: true };
    return { on: r.dueOn, label: r.dueIsExpected ? "payment expected" : "payment due", late: false };
  }
  if (r.goLiveOn && r.payStatus === "NOT_INVOICED") return { on: r.goLiveOn, label: "goes live", late: false };
  return null;
}

/**
 * The deals list: a table when there's room, stacked cards otherwise.
 * Five columns: who, status, deal value, what lands in the bank, and the next date.
 */
export function DealsTable({ rows }: { rows: DealRow[] }) {
  return (
    <div className="@container">
      <div className="bg-card hidden overflow-x-auto rounded-[22px] border-[1.5px] @min-[48rem]:block">
        <table className="w-full min-w-[46rem] text-sm">
          <thead>
            <tr className="border-b">
              {[
                ["Brand · campaign", "text-left pl-5"],
                ["Status", "text-left"],
                ["Deal value", "text-right"],
                ["Lands in bank", "text-right"],
                ["Next date", "text-left pr-5 pl-6"],
              ].map(([h, cls]) => (
                <th key={h} className={cn("label-caps h-11 px-2.5 whitespace-nowrap", cls)}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const note = bankNote(r);
              const next = nextDate(r);
              return (
                <tr
                  key={r.id}
                  className={cn(
                    "group hover:bg-accent/50 relative border-b transition-colors last:border-0",
                    r.payStatus === "OVERDUE" && "bg-late/[0.05] dark:bg-late/[0.08]",
                  )}
                >
                  <td className="py-3 pr-2.5 pl-5">
                    <Link
                      href={`/deals/${r.id}`}
                      className="flex items-center gap-3 outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring/40"
                    >
                      <BrandMonogram name={r.brand.name} className="size-8 rounded-lg text-[0.625rem]" />
                      <span className="min-w-0">
                        <span className="block max-w-[16rem] truncate font-bold">{r.brand.name}</span>
                        <span className="text-muted-foreground flex max-w-[16rem] items-center gap-1.5 truncate text-xs font-medium">
                          {r.platforms.slice(0, 3).map((p) => (
                            <PlatformIcon key={p} platform={p} className="size-3 shrink-0" />
                          ))}
                          <span className="truncate">{r.title}</span>
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-2.5">
                    <DealStatus r={r} />
                  </td>
                  <td className="px-2.5 text-right">
                    <Money paise={r.amount} />
                    <div className="text-muted-foreground text-[0.6875rem]">{r.isBarter ? "barter" : "before GST"}</div>
                  </td>
                  <td className="px-2.5 text-right">
                    <Money paise={r.breakdown.bankCredit} className="font-bold" />
                    <div
                      className={cn(
                        "text-[0.6875rem]",
                        note.tone === "late" ? "text-late-ink font-semibold" : note.tone === "paid" ? "text-paid-ink" : "text-muted-foreground",
                      )}
                    >
                      {note.text}
                    </div>
                  </td>
                  <td className="py-3 pr-5 pl-6">
                    {next ? (
                      <>
                        <span className={cn("figure block text-[0.8125rem]", next.late && "text-late-ink font-semibold")}>{formatDay(next.on)}</span>
                        <span className={cn("block text-[0.6875rem]", next.late ? "text-late-ink" : "text-muted-foreground")}>{next.label}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2.5 @min-[48rem]:hidden">
        {rows.map((r) => {
          const note = bankNote(r);
          const next = nextDate(r);
          return (
            <li key={r.id}>
              <Link
                href={`/deals/${r.id}`}
                className={cn(
                  "bg-card block rounded-[22px] border-[1.5px] p-4 transition-colors active:bg-accent/60",
                  r.payStatus === "OVERDUE" && "border-late/45 bg-late/[0.04] dark:bg-late/[0.07]",
                )}
              >
                <div className="flex items-start gap-3">
                  <BrandMonogram name={r.brand.name} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-bold">{r.brand.name}</div>
                        <div className="text-muted-foreground truncate text-xs font-medium">{r.title}</div>
                      </div>
                      <span className="figure-display shrink-0 text-lg leading-tight">{formatINR(r.amount)}</span>
                    </div>
                    <div className="mt-3">
                      <DealStatus r={r} />
                    </div>
                    <dl className="text-muted-foreground mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t-[1.5px] border-dashed pt-3 text-xs font-medium">
                      <dt>Lands in bank</dt>
                      <dd className="figure text-foreground text-right">
                        {formatINR(r.breakdown.bankCredit)}
                        <span className={cn("block text-[0.6875rem]", note.tone === "late" ? "text-late-ink" : note.tone === "paid" ? "text-paid-ink" : "text-muted-foreground")}>
                          {note.text}
                        </span>
                      </dd>
                      {next && (
                        <>
                          <dt className="first-letter:uppercase">{next.label}</dt>
                          <dd className={cn("figure text-right", next.late ? "text-late-ink" : "text-foreground")}>{formatDayShort(next.on)}</dd>
                        </>
                      )}
                    </dl>
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
