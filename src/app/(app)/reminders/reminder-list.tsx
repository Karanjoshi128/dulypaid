"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, CheckCheck, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDayShort } from "@/lib/dates";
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

const ROW_TONE: Record<ReminderItem["severity"], string> = {
  CRITICAL: "border-late/35 bg-late/[0.045]",
  WARN: "border-due/35 bg-due/[0.05]",
  INFO: "",
};

const TITLE_TONE: Record<ReminderItem["category"], string> = {
  OVERDUE: "text-late-ink",
  PAYMENT: "text-due-ink",
  TAX: "text-tax-ink",
  CAMPAIGN: "text-foreground",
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
              !r.read && ROW_TONE[r.severity],
              r.read && "opacity-70",
            )}
          >
            <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", r.read ? "bg-transparent" : r.severity === "CRITICAL" ? "bg-late" : r.severity === "WARN" ? "bg-due" : "bg-sent")} />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug">
                {r.subject && <span className="font-semibold">{r.subject}</span>}
                {r.subject && <span className="text-muted-foreground"> · </span>}
                <span className={cn("font-medium", TITLE_TONE[r.category])}>{r.title}</span>
              </p>
              {r.detail && <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{r.detail}</p>}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {r.href && (
                  <Button render={<Link href={r.href} />} variant="outline" size="xs">
                    Open
                  </Button>
                )}
                {r.filing && canFile && <MarkFiledButton target={r.filing} today={today} size="xs" />}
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
