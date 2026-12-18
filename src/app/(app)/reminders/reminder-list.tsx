"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, CheckCheck, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDayShort } from "@/lib/dates";
import { isPaymentKind } from "@/lib/tax-calendar";
import { cn } from "@/lib/utils";
import { markAllRead, markRead } from "./actions";
import { MarkFiledButton, type FilingTarget } from "../tax/mark-filed";

export interface ReminderItem {
  id: string;
  category: "OVERDUE" | "PAYMENT" | "TAX" | "CAMPAIGN";
  severity: "INFO" | "WARN" | "CRITICAL";
  subject: string | null;
  title: string;
  detail: string | null;
  href: string | null;
  dueOn: string | null;
  read: boolean;
  filing: FilingTarget | null;
}

const CAT_LABEL = { OVERDUE: "Overdue", PAYMENT: "Payment", TAX: "Tax", CAMPAIGN: "Campaign" } as const;

/**
 * One tone map for every reminder: late is red, due soon is marigold, the rest
 * is neutral. Only late items tint the whole card, so the red ones stand out.
 */
const TONE: Record<ReminderItem["severity"], { row: string; dot: string; title: string }> = {
  CRITICAL: { row: "border-late/35 bg-late/[0.045]", dot: "bg-late", title: "text-late-ink" },
  WARN: { row: "", dot: "bg-due", title: "text-due-ink" },
  INFO: { row: "", dot: "bg-muted-foreground/45", title: "text-foreground" },
};

export function ReminderList({
  items,
  today,
  canFile,
  category,
}: {
  items: ReminderItem[];
  today: string;
  canFile: boolean;
  category?: string;
}) {
  const [, start] = useTransition();
  const [list, setRead] = useOptimistic(items, (state, { id, read }: { id: string | "all"; read: boolean }) =>
    state.map((i) => (id === "all" || i.id === id ? { ...i, read } : i)),
  );
  const unread = list.filter((i) => !i.read).length;

  return (
    <div className="space-y-3">
      {unread > 0 && (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              start(async () => {
                setRead({ id: "all", read: true });
                const res = await markAllRead(category);
                if (!res.ok) toast.error(res.error);
              })
            }
          >
            <CheckCheck /> Mark all read
          </Button>
        </div>
      )}
      <ul className="space-y-2">
        {list.map((r) => (
          <li
            key={r.id}
            className={cn(
              "bg-card flex flex-wrap items-start gap-x-4 gap-y-3 rounded-2xl border p-4 transition-colors sm:flex-nowrap sm:p-5",
              !r.read && TONE[r.severity].row,
            )}
          >
            <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", r.read ? "bg-transparent" : TONE[r.severity].dot)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug">
                {r.subject && <span className="font-semibold">{r.subject}</span>}
                {r.subject && <span className="text-muted-foreground"> · </span>}
                <span className={cn("font-medium", TONE[r.severity].title)}>{r.title}</span>
              </p>
              {r.detail && <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{r.detail}</p>}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {r.href && (
                  <Button render={<Link href={r.href} />} variant="outline" size="xs">
                    Open
                  </Button>
                )}
                {r.filing && canFile && (
                  <MarkFiledButton
                    target={r.filing}
                    today={today}
                    size="xs"
                    label={isPaymentKind(r.filing.kind) ? "Mark paid" : "Mark filed"}
                  />
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-start gap-3 max-sm:w-full max-sm:justify-between max-sm:pl-6">
              <div className="text-right">
                <div className="label-caps">{CAT_LABEL[r.category]}</div>
                {r.dueOn && <div className="figure text-muted-foreground mt-0.5 text-xs">{formatDayShort(r.dueOn)}</div>}
              </div>
              <button
                type="button"
                aria-label={r.read ? "Mark unread" : "Mark read"}
                title={r.read ? "Mark unread" : "Mark read"}
                onClick={() =>
                  start(async () => {
                    setRead({ id: r.id, read: !r.read });
                    const res = await markRead(r.id, !r.read);
                    if (!res.ok) toast.error(res.error);
                  })
                }
                className="hover:bg-accent text-muted-foreground hover:text-foreground grid size-8 place-items-center rounded-lg border transition-colors"
              >
                {r.read ? <RotateCcw className="size-3.5" /> : <Check className="size-4" />}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
