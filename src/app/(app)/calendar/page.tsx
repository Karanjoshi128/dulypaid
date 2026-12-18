import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  addMonths,
  dateToISO,
  endOfMonth,
  formatDay,
  formatMonth,
  todayISO,
  weekdayShort,
} from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { deliverableLabel } from "@/lib/labels";
import { deadlinesBetween } from "@/lib/tax-calendar";
import { taxSettingsOf } from "@/lib/server/notifications";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Calendar" };
export const dynamic = "force-dynamic";

type Kind = "draft" | "live" | "due" | "late" | "paid" | "tax" | "exclusive" | "rights";

interface CalEvent {
  day: string;
  kind: Kind;
  title: string;
  sub: string;
  href: string;
}

const KIND: Record<Kind, { label: string; chip: string; dot: string }> = {
  draft: { label: "Draft due", chip: "bg-sent/10 text-sent-ink", dot: "bg-sent" },
  live: { label: "Goes live", chip: "bg-foreground/[0.07] text-foreground", dot: "bg-foreground" },
  due: { label: "Payment due", chip: "bg-due/14 text-due-ink", dot: "bg-due" },
  late: { label: "Payment late", chip: "bg-late/12 text-late-ink", dot: "bg-late" },
  paid: { label: "Paid", chip: "bg-paid/12 text-paid-ink", dot: "bg-paid" },
  tax: { label: "Tax deadline", chip: "bg-tax/10 text-tax-ink", dot: "bg-tax" },
  exclusive: { label: "Exclusivity ends", chip: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
  rights: { label: "Usage rights end", chip: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
};

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const today = todayISO();
  const month = m && /^\d{4}-\d{2}$/.test(m) ? m : today.slice(0, 7);
  const first = `${month}-01`;
  const last = endOfMonth(first);
  // Grid runs Monday to Sunday.
  const offset = (["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(weekdayShort(first)) + 7) % 7;
  const gridStart = addDays(first, -offset);
  const cells = Array.from({ length: Math.ceil((offset + Number(last.slice(8))) / 7) * 7 }, (_, i) => addDays(gridStart, i));
  const range = { gte: new Date(`${cells[0]}T00:00:00Z`), lte: new Date(`${cells[cells.length - 1]}T00:00:00Z`) };

  const [deliverables, invoices, payments, deals, filings] = await Promise.all([
    prisma.deliverable.findMany({
      where: {
        workspaceId: ws.id,
        deal: { stage: { not: "LOST" } },
        OR: [{ draftDueOn: range }, { goLiveOn: range }, { wentLiveOn: range }],
      },
      include: { deal: { select: { id: true, brand: { select: { name: true } } } } },
    }),
    prisma.invoice.findMany({
      where: { workspaceId: ws.id, status: { in: ["ISSUED", "SENT"] }, paidAt: null, dueOn: range },
      include: { brand: { select: { name: true } } },
    }),
    prisma.payment.findMany({
      where: { workspaceId: ws.id, receivedOn: range },
      include: { deal: { select: { id: true, brand: { select: { name: true } } } } },
    }),
    prisma.deal.findMany({
      where: { workspaceId: ws.id, stage: { not: "LOST" }, OR: [{ exclusivityUntil: range }, { usageRightsUntil: range }] },
      include: { brand: { select: { name: true } } },
    }),
    prisma.taxFiling.findMany({ where: { workspaceId: ws.id }, select: { kind: true, period: true } }),
  ]);
  const filed = new Set(filings.map((f) => `${f.kind}:${f.period}`));

  const events: CalEvent[] = [];
  for (const v of deliverables) {
    const label = deliverableLabel(v);
    const draft = dateToISO(v.draftDueOn);
    if (draft && ["NOT_STARTED", "DRAFTING", "CHANGES"].includes(v.status)) {
      events.push({ day: draft, kind: "draft", title: v.deal.brand.name, sub: `${label} draft`, href: `/deals/${v.dealId}` });
    }
    const live = dateToISO(v.wentLiveOn ?? v.goLiveOn);
    if (live) events.push({ day: live, kind: "live", title: v.deal.brand.name, sub: label, href: `/deals/${v.dealId}` });
  }
  for (const i of invoices) {
    const due = dateToISO(i.dueOn)!;
    events.push({
      day: due,
      kind: due < today ? "late" : "due",
      title: i.brand.name,
      sub: `${formatINR(Math.max(0, i.total - i.settled))} · ${i.number}`,
      href: `/invoices/${i.id}`,
    });
  }
  for (const p of payments) {
    events.push({ day: dateToISO(p.receivedOn), kind: "paid", title: p.deal.brand.name, sub: `${formatINR(p.amount)} received`, href: `/deals/${p.deal.id}` });
  }
  for (const d of deals) {
    const excl = dateToISO(d.exclusivityUntil);
    if (excl && excl >= cells[0] && excl <= cells[cells.length - 1]) {
      events.push({ day: excl, kind: "exclusive", title: d.brand.name, sub: `Exclusivity ends · ${d.title}`, href: `/deals/${d.id}` });
    }
    const rights = dateToISO(d.usageRightsUntil);
    if (rights && rights >= cells[0] && rights <= cells[cells.length - 1]) {
      events.push({ day: rights, kind: "rights", title: d.brand.name, sub: `Usage rights end · ${d.title}`, href: `/deals/${d.id}` });
    }
  }
  for (const t of deadlinesBetween(cells[0], cells[cells.length - 1], taxSettingsOf(ws))) {
    if (filed.has(`${t.kind}:${t.period}`)) continue;
    events.push({ day: t.dueOn, kind: "tax", title: t.title, sub: "Tax deadline", href: "/tax" });
  }
  const byDay = new Map<string, CalEvent[]>();
  for (const e of events) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  const monthEvents = events.filter((e) => e.day >= first && e.day <= last).sort((a, b) => a.day.localeCompare(b.day));

  const prev = addMonths(first, -1).slice(0, 7);
  const next = addMonths(first, 1).slice(0, 7);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow="Calendar"
        title={
          <>
            {formatMonth(month).split(" ")[0]} <em>{month.slice(0, 4)}</em>
          </>
        }
        description={`${monthEvents.length} thing${monthEvents.length === 1 ? "" : "s"} on the books this month: drafts, go-lives, payments and tax dates.`}
        actions={
          <div className="flex items-center gap-1.5">
            <Button render={<Link href={`/calendar?m=${prev}`} />} variant="outline" size="icon" aria-label="Previous month">
              <ChevronLeft />
            </Button>
            <Button render={<Link href="/calendar" />} variant="outline">
              Today
            </Button>
            <Button render={<Link href={`/calendar?m=${next}`} />} variant="outline" size="icon" aria-label="Next month">
              <ChevronRight />
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {(Object.keys(KIND) as Kind[]).map((k) => (
          <span key={k} className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <span className={cn("size-2 rounded-full", KIND[k].dot)} /> {KIND[k].label}
          </span>
        ))}
      </div>

      <div className="bg-card overflow-hidden rounded-2xl border">
        <div className="grid grid-cols-7 border-b">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="label-caps px-2 py-2 text-center sm:text-left">
              <span aria-hidden className="sm:hidden">{d[0]}</span>
              <span className="max-sm:sr-only">{d}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((day, i) => {
            const list = byDay.get(day) ?? [];
            const inMonth = day.startsWith(month);
            const isToday = day === today;
            return (
              <div
                key={day}
                className={cn(
                  "min-h-16 border-b p-1 sm:min-h-28 sm:p-1.5",
                  (i + 1) % 7 !== 0 && "border-r",
                  !inMonth && "bg-muted/40",
                  i >= cells.length - 7 && "border-b-0",
                )}
              >
                <div
                  className={cn(
                    "figure mb-1 grid size-6 place-items-center rounded-full text-xs",
                    isToday ? "bg-foreground text-background font-semibold" : inMonth ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {Number(day.slice(8))}
                </div>
                {/* phones: dots */}
                <div className="flex flex-wrap gap-0.5 sm:hidden">
                  {list.slice(0, 6).map((e, j) => (
                    <span key={j} className={cn("size-1.5 rounded-full", KIND[e.kind].dot)} />
                  ))}
                </div>
                {/* desktop: chips */}
                <ul className="hidden space-y-0.5 sm:block">
                  {list.slice(0, 3).map((e, j) => (
                    <li key={j}>
                      <Link href={e.href} title={`${e.title}: ${e.sub}`} className={cn("block truncate rounded px-1.5 py-0.5 text-[0.6875rem] leading-tight font-medium hover:opacity-80", KIND[e.kind].chip)}>
                        {e.title}
                      </Link>
                    </li>
                  ))}
                  {list.length > 3 && <li className="text-muted-foreground px-1.5 text-[0.625rem]">+{list.length - 3} more</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-[0.9375rem] font-semibold tracking-tight">This month, in order</h2>
        {monthEvents.length === 0 ? (
          <p className="text-muted-foreground bg-card rounded-2xl border px-5 py-8 text-sm">A quiet month so far.</p>
        ) : (
          <ol className="bg-card divide-y overflow-hidden rounded-2xl border">
            {monthEvents.map((e, i) => (
              <li key={i}>
                <Link href={e.href} className="hover:bg-accent/50 flex items-center gap-4 px-4 py-3 transition-colors sm:px-5">
                  <span className={cn("figure w-16 shrink-0 text-xs", e.day === today ? "text-foreground font-semibold" : "text-muted-foreground")}>
                    {formatDay(e.day).replace(/ \d{4}$/, "")}
                  </span>
                  <span className={cn("size-2 shrink-0 rounded-full", KIND[e.kind].dot)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{e.title}</span>
                    <span className="text-muted-foreground block truncate text-xs">{e.sub}</span>
                  </span>
                  <span className="label-caps hidden shrink-0 sm:block">{KIND[e.kind].label}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
