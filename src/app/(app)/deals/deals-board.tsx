"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Clock, MoreHorizontal, ReceiptText } from "lucide-react";
import { BrandMonogram } from "@/components/bits";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDayShort } from "@/lib/dates";
import { formatINR, formatINRCompact } from "@/lib/money";
import { STAGE_HINT, STAGE_LABEL, STAGES, type Stage } from "@/lib/labels";
import type { PayStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import { setDealStage } from "./actions";

export interface BoardCard {
  id: string;
  title: string;
  stage: string;
  brand: string;
  amount: number;
  net: number;
  outstanding: number;
  payStatus: PayStatus;
  daysLate: number;
  dueOn: string | null;
  dueIsExpected: boolean;
  deliverables: { total: number; live: number };
}

/** The column where the work is done and the money hasn't landed: tinted pink. */
const WAITING: Stage = "DELIVERED";

const TAG = {
  late: "bg-late/12 text-late-ink dark:bg-late/18",
  due: "bg-due/18 text-due-ink dark:bg-due/16",
  paid: "bg-paid/12 text-paid-ink dark:bg-paid/16",
  ink: "bg-foreground text-background",
  muted: "bg-muted text-muted-foreground",
} as const;

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** The one line of status a card carries, in plain words. */
function cardTag(c: BoardCard): { tone: keyof typeof TAG; text: string; icon?: "late" | "paid" | "invoice" } | null {
  if (c.stage === "LOST") return { tone: "muted", text: "Lost" };
  switch (c.payStatus) {
    case "OVERDUE":
      return { tone: "late", text: `${plural(c.daysLate, "day")} late`, icon: "late" };
    case "DUE_SOON":
      return { tone: "due", text: c.dueOn ? `Due ${formatDayShort(c.dueOn)}` : "Due soon" };
    case "PARTIAL":
      return { tone: "due", text: `${formatINRCompact(c.outstanding)} ${c.dueOn ? `due ${formatDayShort(c.dueOn)}` : "to come"}` };
    case "AWAITING":
      return { tone: "muted", text: c.dueOn ? `Due ${formatDayShort(c.dueOn)}` : "Awaiting payment" };
    case "PAID":
      return { tone: "paid", text: "Paid", icon: "paid" };
  }
  // Not invoiced yet.
  if (c.stage === "DELIVERED") return { tone: "ink", text: "Send invoice", icon: "invoice" };
  if (c.stage === "CLOSED") return { tone: "muted", text: "Closed" };
  if (c.deliverables.total === 0) return c.dueOn ? { tone: "muted", text: `Due ~${formatDayShort(c.dueOn)}` } : null;
  if (c.stage === "INBOUND" || c.stage === "NEGOTIATING") return { tone: "muted", text: plural(c.deliverables.total, "deliverable") };
  return { tone: "muted", text: `${c.deliverables.live}/${c.deliverables.total} live` };
}

/** Pipeline board. Cards move with a "Move to" menu: it works on touch and keyboard. */
export function DealsBoard({ cards, canWrite }: { cards: BoardCard[]; canWrite: boolean }) {
  const [, start] = useTransition();
  const [optimistic, move] = useOptimistic(cards, (state, { id, stage }: { id: string; stage: string }) =>
    state.map((c) => (c.id === id ? { ...c, stage } : c)),
  );

  function onMove(id: string, stage: Stage) {
    start(async () => {
      move({ id, stage });
      const res = await setDealStage(id, stage);
      if (!res.ok) toast.error(res.error);
    });
  }

  return (
    <div className="relative -mx-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0" role="region" aria-label="Deal board" tabIndex={0}>
      <div className="flex w-max items-start gap-3.5">
        {STAGES.map((stage) => {
          // Late deals lead their column; the rest keep the list's order.
          const col = optimistic
            .filter((c) => c.stage === stage)
            .sort((x, y) => Number(y.payStatus === "OVERDUE") - Number(x.payStatus === "OVERDUE"));
          // Lost deals get a column only when there are some.
          if (stage === "LOST" && col.length === 0) return null;
          const total = col.reduce((s, c) => s + c.amount, 0);
          return (
            <section
              key={stage}
              aria-labelledby={`col-${stage}`}
              className={cn(
                "flex w-[17.5rem] shrink-0 flex-col rounded-[22px] p-3.5",
                stage === WAITING ? "bg-brand/10 dark:bg-brand/[0.09]" : "bg-canvas",
                // On a phone, skip empty columns: less sideways scrolling.
                col.length === 0 && "max-sm:hidden",
              )}
            >
              <header className="px-1 pt-0.5 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 id={`col-${stage}`} className="text-sm font-extrabold">
                    {STAGE_LABEL[stage]}
                  </h2>
                  <span className="bg-card figure inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-bold">
                    <span className="sr-only">{plural(col.length, "deal")}</span>
                    <span aria-hidden>{col.length}</span>
                  </span>
                </div>
                <p className="text-muted-foreground mt-0.5 text-xs font-medium">
                  {STAGE_HINT[stage]}
                  {total > 0 && (
                    <>
                      {" · "}
                      <span className="figure">{formatINRCompact(total)}</span>
                    </>
                  )}
                </p>
              </header>
              <ul className="flex min-h-24 flex-col gap-2.5">
                {col.map((c) => {
                  const tag = cardTag(c);
                  const late = c.payStatus === "OVERDUE";
                  return (
                    <li
                      key={c.id}
                      className={cn(
                        "bg-card group relative rounded-[18px] p-3.5",
                        late ? "pop-sm" : "border-[1.5px]",
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <BrandMonogram name={c.brand} />
                        <Link
                          href={`/deals/${c.id}`}
                          className={cn(
                            "focus-visible:after:ring-ring/45 min-w-0 flex-1 outline-none after:absolute after:inset-0 after:rounded-[18px] focus-visible:after:ring-3",
                            canWrite && "pr-6",
                          )}
                        >
                          <span className="block truncate text-[0.9375rem] font-bold">{c.brand}</span>
                          <span className="text-muted-foreground block truncate text-xs font-medium">{c.title}</span>
                        </Link>
                        {canWrite && (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              aria-label={`Move ${c.title}`}
                              className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring/45 absolute top-2 right-2 z-10 grid size-8 place-items-center rounded-[10px] outline-none focus-visible:ring-3"
                            >
                              <MoreHorizontal className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuGroup>
                                <DropdownMenuLabel>Move to</DropdownMenuLabel>
                                {STAGES.filter((s) => s !== c.stage).map((s) => (
                                  <DropdownMenuItem key={s} onClick={() => onMove(c.id, s)}>
                                    {STAGE_LABEL[s]}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="figure-display text-lg leading-none">{formatINR(c.amount)}</span>
                        {tag &&
                          (tag.icon === "invoice" && canWrite ? (
                            <Link
                              href={`/invoices/new?deal=${c.id}`}
                              className={cn(
                                "focus-visible:ring-ring/45 relative z-10 inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold whitespace-nowrap outline-none hover:opacity-90 focus-visible:ring-3 focus-visible:ring-offset-2",
                                TAG[tag.tone],
                              )}
                            >
                              <ReceiptText className="size-3" aria-hidden />
                              {tag.text}
                              <span className="sr-only"> for {c.title}</span>
                            </Link>
                          ) : (
                            <span
                              className={cn(
                                "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold whitespace-nowrap",
                                TAG[tag.tone === "ink" ? "muted" : tag.tone],
                              )}
                            >
                              {tag.icon === "late" && <Clock className="size-3" strokeWidth={2.4} aria-hidden />}
                              {tag.icon === "paid" && <Check className="size-3" strokeWidth={2.8} aria-hidden />}
                              {tag.icon === "invoice" ? "Not invoiced" : tag.text}
                            </span>
                          ))}
                      </div>
                    </li>
                  );
                })}
                {col.length === 0 && (
                  <li className="text-muted-foreground border-foreground/15 grid h-20 place-items-center rounded-[18px] border-[1.5px] border-dashed text-xs font-semibold">
                    Nothing here
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
