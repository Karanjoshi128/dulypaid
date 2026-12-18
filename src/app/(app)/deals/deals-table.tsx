import Link from "next/link";
import { BrandMonogram, Money, PayStatusPill, StagePill } from "@/components/bits";
import { PlatformIcon } from "@/components/platform-icons";
import { formatDay, formatDayShort } from "@/lib/dates";
import { formatINR as formatMoney } from "@/lib/money";
import type { DealRow } from "@/lib/server/deals";
import { cn } from "@/lib/utils";

/**
 * The deals list: a table when there's room, stacked cards otherwise.
 * Sized by the list's own width; the Invoiced column joins when there's space for it.
 */
export function DealsTable({ rows }: { rows: DealRow[] }) {
  return (
    <div className="@container">
      <div className="bg-card hidden overflow-x-auto rounded-[22px] border-[1.5px] @min-[56rem]:block">
        <table className="w-full min-w-[54rem] text-sm">
          <thead>
            <tr className="border-b">
              {[
                ["Brand · campaign", "text-left pl-5"],
                ["Stage", "text-left"],
                ["Locked", "text-right"],
                ["Net receivable", "text-right"],
                ["Invoiced", "text-left hidden @min-[70rem]:table-cell"],
                ["Payment due", "text-left"],
                ["Received", "text-right"],
                ["Outstanding", "text-right pr-5"],
              ].map(([h, cls]) => (
                <th key={h} className={cn("label-caps h-11 px-2.5 whitespace-nowrap", cls)}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className={cn(
                  "group hover:bg-accent/50 relative border-b transition-colors last:border-0",
                  r.payStatus === "OVERDUE" && "bg-late/[0.05] dark:bg-late/[0.08]",
                )}
              >
                <td className="py-3 pr-2.5 pl-5">
                  <Link href={`/deals/${r.id}`} className="flex items-center gap-3 outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring/40">
                    <BrandMonogram name={r.brand.name} className="size-8 rounded-lg text-[0.625rem]" />
                    <span className="min-w-0">
                      <span className="block max-w-[14rem] truncate font-bold">{r.brand.name}</span>
                      <span className="text-muted-foreground flex max-w-[14rem] items-center gap-1.5 truncate text-xs font-medium">
                        {r.platforms.slice(0, 3).map((p) => (
                          <PlatformIcon key={p} platform={p} className="size-3 shrink-0" />
                        ))}
                        <span className="truncate">{r.title}</span>
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="px-2.5">
                  <StagePill stage={r.stage} />
                </td>
                <td className="px-2.5 text-right">
                  <Money paise={r.amount} />
                  {r.isBarter && <div className="text-muted-foreground text-[0.6875rem]">barter</div>}
                </td>
                <td className="px-2.5 text-right">
                  <Money paise={r.breakdown.netReceivable} className="font-bold" />
                </td>
                <td className="hidden px-2.5 @min-[70rem]:table-cell">
                  {r.invoiceOn ? (
                    <span className="figure text-xs">{formatDay(r.invoiceOn)}</span>
                  ) : (
                    <span className="text-muted-foreground text-xs">Not yet</span>
                  )}
                </td>
                <td className="px-2.5">
                  {r.dueOn ? (
                    <div className="flex flex-col items-start gap-0.5">
                      <span
                        className={cn(
                          "figure inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs",
                          r.payStatus === "OVERDUE"
                            ? "highlight-late text-late-ink"
                            : r.payStatus === "DUE_SOON"
                              ? "bg-due/12 text-due-ink"
                              : r.dueIsExpected
                                ? "text-muted-foreground"
                                : "",
                        )}
                      >
                        {formatDay(r.dueOn)}
                        <span className={cn("rounded px-1 text-[0.625rem]", r.payStatus === "OVERDUE" ? "bg-card/85" : "bg-foreground/[0.06]")}>
                          +{r.termsDays}d
                        </span>
                      </span>
                      <span className={cn("text-[0.6875rem]", r.payStatus === "OVERDUE" ? "text-late-ink" : "text-muted-foreground")}>
                        {r.payStatus === "OVERDUE"
                          ? `overdue by ${r.daysLate} day${r.daysLate === 1 ? "" : "s"}`
                          : r.payStatus === "PAID"
                            ? "paid"
                            : r.dueIsExpected
                              ? "expected, from go-live"
                              : null}
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground text-xs">-</span>
                  )}
                </td>
                <td className="px-2.5 text-right">
                  {r.received > 0 ? <Money paise={r.received} tone="pos" /> : <span className="text-muted-foreground">-</span>}
                </td>
                <td className="py-3 pr-5 pl-2.5 text-right">
                  {r.outstanding > 0 ? (
                    <Money paise={r.outstanding} className={cn(r.payStatus === "OVERDUE" && "text-late-ink font-bold")} />
                  ) : r.invoiced > 0 ? (
                    <PayStatusPill status="PAID" />
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2.5 @min-[56rem]:hidden">
        {rows.map((r) => (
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
                    <span className="figure-display shrink-0 text-lg leading-tight">{formatMoney(r.amount)}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <PayStatusPill status={r.payStatus} daysLate={r.daysLate} />
                    <StagePill stage={r.stage} />
                  </div>
                  <dl className="text-muted-foreground mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t-[1.5px] border-dashed pt-3 text-xs font-medium">
                    <dt>Net receivable</dt>
                    <dd className="figure text-foreground text-right">{formatMoney(r.breakdown.netReceivable)}</dd>
                    {r.dueOn && (
                      <>
                        <dt>{r.dueIsExpected ? "Expected" : "Due"}</dt>
                        <dd className={cn("figure text-right", r.payStatus === "OVERDUE" ? "text-late-ink" : "text-foreground")}>
                          {formatDayShort(r.dueOn)}
                        </dd>
                      </>
                    )}
                    {r.outstanding > 0 && (
                      <>
                        <dt>Outstanding</dt>
                        <dd className="figure text-foreground text-right">{formatMoney(r.outstanding)}</dd>
                      </>
                    )}
                  </dl>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

