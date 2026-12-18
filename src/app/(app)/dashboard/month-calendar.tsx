import Link from "next/link";
import { addDays, endOfMonth, formatDay, startOfMonth, weekdayShort } from "@/lib/dates";
import { cn } from "@/lib/utils";

export type CalKind = "late" | "pay" | "tax" | "content";

export interface CalEvent {
  day: string;
  kind: CalKind;
  label: string;
  href: string;
}

export const CAL_DOT: Record<CalKind, string> = {
  late: "bg-late",
  pay: "bg-teal",
  tax: "bg-mari",
  content: "bg-lilac",
};

const LEGEND: { kind: CalKind; label: string }[] = [
  { kind: "late", label: "late" },
  { kind: "pay", label: "pay" },
  { kind: "tax", label: "tax" },
  { kind: "content", label: "content" },
];

const ORDER: CalKind[] = ["late", "pay", "tax", "content"];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** This month at a glance: a Monday-first grid with a dot per kind of thing on each day. */
export function MonthCalendar({ today, events, className }: { today: string; events: CalEvent[]; className?: string }) {
  const first = startOfMonth(today);
  const last = endOfMonth(today);
  const month = today.slice(0, 7);
  const offset = WEEK.indexOf(weekdayShort(first));
  const days = Array.from({ length: Number(last.slice(8)) }, (_, i) => addDays(first, i));
  const byDay = new Map<string, CalEvent[]>();
  for (const e of events) if (e.day.startsWith(month)) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  const year = month.slice(0, 4);

  return (
    <section aria-labelledby="cal-title" className={cn("bg-card rounded-[22px] border-[1.5px] p-4 sm:p-[1.125rem]", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="cal-title" className="font-display text-xl font-semibold tracking-[-0.02em]">
          <Link href="/calendar" className="hover:text-brand-ink rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/45">
            {fullMonth(month)}
            <span className="sr-only"> {year}, open the calendar</span>
          </Link>
        </h2>
        <ul className="text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold" aria-label="Legend">
          {LEGEND.map((l) => (
            <li key={l.kind} className="inline-flex items-center gap-1">
              <span aria-hidden className={cn("size-2 rounded-full", CAL_DOT[l.kind])} />
              {l.label}
            </li>
          ))}
        </ul>
      </div>
      <div aria-hidden className="text-muted-foreground mt-3 grid grid-cols-7 gap-0.5 text-center text-[0.6875rem] font-bold">
        {WEEK.map((d) => (
          <span key={d}>{d[0]}</span>
        ))}
      </div>
      <ol className="mt-1 grid grid-cols-7 gap-0.5" aria-label={`${fullMonth(month)} ${year}`}>
        {Array.from({ length: offset }, (_, i) => (
          <li key={`pad-${i}`} aria-hidden />
        ))}
        {days.map((day) => {
          const list = byDay.get(day) ?? [];
          const kinds = ORDER.filter((k) => list.some((e) => e.kind === k));
          const isToday = day === today;
          const n = Number(day.slice(8));
          const body = (
            <>
              <span>{n}</span>
              <span className="flex h-[5px] items-center gap-[3px]">
                {kinds.map((k) => (
                  <span key={k} className={cn("size-[5px] rounded-full", CAL_DOT[k])} />
                ))}
              </span>
            </>
          );
          const cell = cn(
            "flex h-[38px] flex-col items-center justify-center gap-[3px] rounded-[10px] text-xs leading-none",
            isToday ? "bg-foreground text-background font-extrabold" : "font-medium",
          );
          if (list.length === 0) {
            return (
              <li key={day} aria-hidden={!isToday || undefined}>
                <span className={cell} aria-current={isToday ? "date" : undefined}>
                  {isToday && <span className="sr-only">Today, {formatDay(day)}: nothing scheduled.</span>}
                  <span aria-hidden className="contents">
                    {body}
                  </span>
                </span>
              </li>
            );
          }
          const hrefs = new Set(list.map((e) => e.href));
          const href = hrefs.size === 1 ? list[0].href : `/calendar?m=${month}`;
          const label = `${isToday ? "Today, " : ""}${formatDay(day)}: ${list.map((e) => e.label).join("; ")}`;
          return (
            <li key={day}>
              <Link
                href={href}
                aria-label={label}
                title={label}
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  cell,
                  "outline-none focus-visible:ring-3 focus-visible:ring-ring/45",
                  !isToday && "hover:bg-muted",
                )}
              >
                {body}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function fullMonth(month: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "long" }).format(new Date(`${month}-01T00:00:00Z`));
}
