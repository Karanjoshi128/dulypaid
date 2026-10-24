"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { MoreHorizontal } from "lucide-react";
import { BrandMonogram, PayStatusPill } from "@/components/bits";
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
  payStatus: PayStatus;
  daysLate: number;
  dueOn: string | null;
  deliverables: { total: number; live: number };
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
    <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
      <div className="flex w-max gap-3">
        {STAGES.map((stage) => {
          const col = optimistic.filter((c) => c.stage === stage);
          const total = col.reduce((s, c) => s + c.amount, 0);
          return (
            <section key={stage} className="bg-muted/40 flex w-[17rem] shrink-0 flex-col rounded-2xl border p-2">
              <header className="flex items-baseline justify-between gap-2 px-2 pt-1.5 pb-2.5">
                <div>
                  <h3 className="text-[0.8125rem] font-semibold">
                    {STAGE_LABEL[stage]} <span className="text-muted-foreground font-mono text-xs font-normal">{col.length}</span>
                  </h3>
                  <p className="text-muted-foreground text-[0.6875rem]">{STAGE_HINT[stage]}</p>
                </div>
                {total > 0 && <span className="figure text-muted-foreground text-xs">{formatINRCompact(total)}</span>}
              </header>
              <ul className="flex min-h-24 flex-col gap-2">
                {col.map((c) => (
                  <li key={c.id} className="bg-card group relative rounded-xl border p-3 shadow-[0_1px_2px_0_rgb(40_30_10/0.04)]">
                    <div className="flex items-start gap-2.5">
                      <BrandMonogram name={c.brand} className="size-7 rounded-lg text-[0.5625rem]" />
                      <Link href={`/deals/${c.id}`} className="min-w-0 flex-1 outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring/40">
                        <div className="truncate text-[0.8125rem] font-medium">{c.brand}</div>
                        <div className="text-muted-foreground truncate text-xs">{c.title}</div>
                      </Link>
                      {canWrite && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label="Move deal"
                            className="text-muted-foreground hover:bg-accent hover:text-foreground relative z-10 -mt-1 -mr-1 grid size-7 place-items-center rounded-md"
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
                    <div className="mt-3 flex items-end justify-between gap-2">
                      <div>
                        <div className="figure text-sm font-medium">{formatINR(c.amount)}</div>
                        <div className="text-muted-foreground text-[0.6875rem]">
                          {c.deliverables.total > 0
                            ? `${c.deliverables.live}/${c.deliverables.total} live`
                            : "no deliverables"}
                          {c.dueOn ? ` · due ${formatDayShort(c.dueOn)}` : ""}
                        </div>
                      </div>
                      {c.payStatus !== "NOT_INVOICED" && (
                        <PayStatusPill status={c.payStatus} daysLate={c.daysLate} className={cn("relative z-10 h-5 px-2 text-[0.625rem]")} />
                      )}
                    </div>
                  </li>
                ))}
                {col.length === 0 && (
                  <li className="text-muted-foreground grid h-20 place-items-center rounded-xl border border-dashed text-xs">Empty</li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
