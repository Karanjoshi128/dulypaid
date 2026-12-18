import { ChevronDown } from "lucide-react";
import { StatusPill } from "@/components/bits";
import { addDays, diffDays, formatDay } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { isPaymentKind, type Deadline } from "@/lib/tax-calendar";
import { cn } from "@/lib/utils";
import { MarkFiledButton } from "./mark-filed";
import { UnmarkFiledButton } from "./tax-client";

export type FiledInfo = { amount: number | null; filedOn: Date };

/** How far ahead "Next 30 days" looks. */
const SOON_DAYS = 30;

export interface DeadlineGroups {
  overdue: Deadline[];
  next: Deadline[];
  later: Deadline[];
  done: Deadline[];
  /** Unfiled deadlines that passed before the workspace joined: not counted as late. */
  before: Deadline[];
}

/**
 * Splits the year's deadlines into the groups the Deadlines tab shows. Only
 * dates on or after the day the workspace joined can be overdue.
 */
export function groupDeadlines(
  deadlines: Deadline[],
  filed: Map<string, FiledInfo>,
  today: string,
  joinedOn: string,
): DeadlineGroups {
  const soon = addDays(today, SOON_DAYS);
  const g: DeadlineGroups = { overdue: [], next: [], later: [], done: [], before: [] };
  for (const d of deadlines) {
    if (filed.has(`${d.kind}:${d.period}`)) g.done.push(d);
    else if (d.dueOn < joinedOn) g.before.push(d);
    else if (d.dueOn < today) g.overdue.push(d);
    else if (d.dueOn <= soon) g.next.push(d);
    else g.later.push(d);
  }
  return g;
}

type RowMode = "open" | "done" | "before";

function DeadlineRow({
  d,
  f,
  mode,
  today,
  canTax,
}: {
  d: Deadline;
  f?: FiledInfo;
  mode: RowMode;
  today: string;
  canTax: boolean;
}) {
  const left = diffDays(d.dueOn, today);
  const isLate = mode === "open" && left < 0;
  const quiet = mode !== "open";
  const paid = isPaymentKind(d.kind);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
      <div className="figure w-[4.75rem] shrink-0 text-xs">
        <div className={cn(isLate ? "text-late-ink" : quiet ? "text-muted-foreground" : "text-foreground")}>
          {formatDay(d.dueOn).replace(/ \d{4}$/, "")}
        </div>
        <div className="text-muted-foreground">{d.dueOn.slice(0, 4)}</div>
      </div>
      <div className="min-w-0 flex-1 basis-48">
        <div className={cn("text-sm", quiet ? "text-muted-foreground" : "font-medium")}>{d.title}</div>
        <div className="text-muted-foreground text-xs">{d.detail}</div>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {f ? (
          <>
            <StatusPill tone="paid">
              {paid ? "Paid" : "Done"} {formatDay(f.filedOn).replace(/ \d{4}$/, "")}
              {f.amount ? ` · ${formatINR(f.amount)}` : ""}
            </StatusPill>
            {canTax && <UnmarkFiledButton kind={d.kind} period={d.period} />}
          </>
        ) : (
          <>
            {mode === "open" && (
              <StatusPill tone={isLate ? "late" : left <= 10 ? "due" : "muted"} live={isLate}>
                {isLate ? `Late ${-left}d` : left === 0 ? "Due today" : left === 1 ? "Tomorrow" : `In ${left}d`}
              </StatusPill>
            )}
            {canTax && (
              <MarkFiledButton
                target={{ kind: d.kind, period: d.period, dueOn: d.dueOn, title: d.title }}
                today={today}
                size="xs"
                variant={quiet ? "ghost" : "outline"}
                label={paid ? "Mark paid" : "Mark filed"}
              />
            )}
          </>
        )}
      </div>
    </li>
  );
}

const HEAD_TONE = {
  late: "text-late-ink",
  due: "text-due-ink",
  muted: "text-muted-foreground",
} as const;

function OpenGroup({
  title,
  tone,
  rows,
  today,
  canTax,
}: {
  title: string;
  tone: keyof typeof HEAD_TONE;
  rows: Deadline[];
  today: string;
  canTax: boolean;
}) {
  if (rows.length === 0) return null;
  return (
    <section className="bg-card overflow-hidden rounded-2xl border" aria-label={title}>
      <h2 className={cn("label-caps flex items-center gap-2 border-b px-4 py-2.5 sm:px-5", HEAD_TONE[tone])}>
        {title}
        <span className="figure text-muted-foreground font-normal">{rows.length}</span>
      </h2>
      <ul className="divide-y">
        {rows.map((d) => (
          <DeadlineRow key={`${d.kind}:${d.period}`} d={d} mode="open" today={today} canTax={canTax} />
        ))}
      </ul>
    </section>
  );
}

function FoldedGroup({
  title,
  hint,
  rows,
  filed,
  mode,
  today,
  canTax,
  defaultOpen,
}: {
  title: string;
  hint: string;
  rows: Deadline[];
  filed: Map<string, FiledInfo>;
  mode: "done" | "before";
  today: string;
  canTax: boolean;
  defaultOpen?: boolean;
}) {
  if (rows.length === 0) return null;
  return (
    <details
      className={cn("group overflow-hidden rounded-2xl border", mode === "before" ? "bg-muted/40" : "bg-card")}
      open={defaultOpen}
    >
      <summary className="hover:bg-accent/50 flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="label-caps text-muted-foreground flex items-center gap-2">
          {title}
          <span className="figure font-normal">{rows.length}</span>
        </span>
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs max-sm:hidden">{hint}</span>
        <ChevronDown aria-hidden className="text-muted-foreground ml-auto size-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <p className="text-muted-foreground border-t px-4 py-2.5 text-xs sm:hidden">{hint}</p>
      <ul className="divide-y border-t">
        {rows.map((d) => (
          <DeadlineRow
            key={`${d.kind}:${d.period}`}
            d={d}
            f={filed.get(`${d.kind}:${d.period}`)}
            mode={mode}
            today={today}
            canTax={canTax}
          />
        ))}
      </ul>
    </details>
  );
}

export function DeadlineList({
  groups,
  filed,
  today,
  joinedOn,
  fy,
  canTax,
}: {
  groups: DeadlineGroups;
  filed: Map<string, FiledInfo>;
  today: string;
  joinedOn: string;
  fy: string;
  canTax: boolean;
}) {
  const nothingOpen = groups.overdue.length + groups.next.length + groups.later.length === 0;
  return (
    <div className="space-y-3">
      <OpenGroup title="Overdue" tone="late" rows={groups.overdue} today={today} canTax={canTax} />
      <OpenGroup title="Next 30 days" tone="due" rows={groups.next} today={today} canTax={canTax} />
      <OpenGroup title="Later" tone="muted" rows={groups.later} today={today} canTax={canTax} />
      {nothingOpen && (
        <p className="bg-card text-muted-foreground rounded-2xl border px-5 py-8 text-center text-sm">
          Nothing open for FY {fy}.
        </p>
      )}
      <FoldedGroup
        title="Done"
        hint="Filed or paid. Undo if you marked one by mistake."
        rows={groups.done}
        filed={filed}
        mode="done"
        today={today}
        canTax={canTax}
      />
      <FoldedGroup
        title="Before you joined"
        hint={`Due before ${formatDay(joinedOn)}, so we don't count them as late. Mark any you've done to keep your records whole.`}
        rows={groups.before}
        filed={filed}
        mode="before"
        today={today}
        canTax={canTax}
        defaultOpen={nothingOpen && groups.done.length === 0}
      />
    </div>
  );
}
