import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, CheckCircle2, Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/page-header";
import { Spotlight } from "@/components/fx/spotlight";
import { BrandMonogram, Money } from "@/components/bits";
import { ColumnChart } from "@/components/column-chart";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  currentFY,
  dateToISO,
  diffDays,
  formatDay,
  formatDayShort,
  formatMonthShort,
  fyMonths,
  fyRange,
  todayISO,
} from "@/lib/dates";
import { formatINR, formatINRCompact } from "@/lib/money";
import { deliverableLabel, STAGE_LABEL, STAGES, type Stage } from "@/lib/labels";
import { deadlinesBetween } from "@/lib/tax-calendar";
import { listDeals } from "@/lib/server/deals";
import { taxSettingsOf } from "@/lib/server/notifications";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date()));
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const today = todayISO();
  const fy = currentFY();
  const range = fyRange(fy);
  const inFy = { gte: new Date(`${range.start}T00:00:00Z`), lte: new Date(`${range.end}T00:00:00Z`) };
  const soon = addDays(today, 14);

  const [deals, attention, invoicesFy, paymentsFy, upcomingDeliverables, dueInvoices, filings, counts] = await Promise.all([
    listDeals(ws.id, ws.reminderLeadDays, { fy }),
    prisma.notification
      .findMany({
        where: { workspaceId: ws.id, resolvedAt: null, severity: { in: ["CRITICAL", "WARN"] } },
        orderBy: { dueOn: "asc" },
        take: 30,
      })
      // Postgres sorts the enum in declaration order (INFO, WARN, CRITICAL): rank here instead.
      .then((list) => list.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "CRITICAL" ? -1 : 1)).slice(0, 6)),
    prisma.invoice.findMany({ where: { workspaceId: ws.id, status: { in: ["ISSUED", "SENT"] }, issueOn: inFy }, select: { issueOn: true, total: true } }),
    prisma.payment.findMany({ where: { workspaceId: ws.id, receivedOn: inFy }, select: { receivedOn: true, amount: true, tdsDeducted: true } }),
    prisma.deliverable.findMany({
      where: {
        workspaceId: ws.id,
        status: { not: "LIVE" },
        deal: { stage: { notIn: ["LOST", "INBOUND", "NEGOTIATING"] } },
        OR: [
          { draftDueOn: { gte: new Date(`${today}T00:00:00Z`), lte: new Date(`${soon}T00:00:00Z`) } },
          { goLiveOn: { gte: new Date(`${today}T00:00:00Z`), lte: new Date(`${soon}T00:00:00Z`) } },
        ],
      },
      include: { deal: { select: { id: true, brand: { select: { name: true } } } } },
    }),
    prisma.invoice.findMany({
      where: { workspaceId: ws.id, status: { in: ["ISSUED", "SENT"] }, paidAt: null, dueOn: { gte: new Date(`${today}T00:00:00Z`), lte: new Date(`${soon}T00:00:00Z`) } },
      include: { brand: { select: { name: true } } },
    }),
    prisma.taxFiling.findMany({ where: { workspaceId: ws.id }, select: { kind: true, period: true } }),
    Promise.all([
      prisma.invoice.count({ where: { workspaceId: ws.id, number: { not: null } } }),
      prisma.deal.count({ where: { workspaceId: ws.id } }),
    ]),
  ]);

  const live = deals.filter((d) => d.stage !== "LOST");
  const booked = live.filter((d) => !["INBOUND", "NEGOTIATING"].includes(d.stage));
  const lockedValue = booked.reduce((s, d) => s + d.amount, 0);
  const netReceivable = booked.reduce((s, d) => s + d.breakdown.netReceivable, 0);
  const received = paymentsFy.reduce((s, p) => s + p.amount, 0);
  const tds = paymentsFy.reduce((s, p) => s + p.tdsDeducted, 0);
  const outstanding = live.reduce((s, d) => s + d.outstanding, 0);
  const overdue = live.filter((d) => d.payStatus === "OVERDUE");
  const dueThisWeek = live.filter((d) => d.dueOn && !d.dueIsExpected && d.payStatus !== "PAID" && d.dueOn >= today && d.dueOn <= addDays(today, 7));

  // Next up: the coming fortnight.
  const filed = new Set(filings.map((f) => `${f.kind}:${f.period}`));
  type Up = { day: string; title: string; sub: string; href: string; tone: string };
  const upcoming: Up[] = [
    ...upcomingDeliverables.flatMap((v) => {
      const out: Up[] = [];
      const draft = dateToISO(v.draftDueOn);
      if (draft && draft >= today && draft <= soon && ["NOT_STARTED", "DRAFTING", "CHANGES"].includes(v.status)) {
        out.push({ day: draft, title: v.deal.brand.name, sub: `${deliverableLabel(v)} draft due`, href: `/deals/${v.dealId}`, tone: "bg-sent" });
      }
      const golive = dateToISO(v.goLiveOn);
      if (golive && golive >= today && golive <= soon) {
        out.push({ day: golive, title: v.deal.brand.name, sub: `${deliverableLabel(v)} goes live`, href: `/deals/${v.dealId}`, tone: "bg-foreground" });
      }
      return out;
    }),
    ...dueInvoices.map((i) => ({
      day: dateToISO(i.dueOn)!,
      title: i.brand.name,
      sub: `${formatINR(Math.max(0, i.total - i.settled))} payment due`,
      href: `/invoices/${i.id}`,
      tone: "bg-due",
    })),
    ...deadlinesBetween(today, soon, taxSettingsOf(ws))
      .filter((d) => !filed.has(`${d.kind}:${d.period}`))
      .map((d) => ({ day: d.dueOn, title: d.title, sub: "Tax deadline", href: "/tax", tone: "bg-tax" })),
  ].sort((a, b) => a.day.localeCompare(b.day));

  const months = fyMonths(fy);
  const columns = months.map((m) => ({
    key: m,
    label: formatMonthShort(m),
    title: formatMonthShort(m) + ` ${m.slice(0, 4)}`,
    value: paymentsFy.filter((p) => dateToISO(p.receivedOn).startsWith(m)).reduce((s, p) => s + p.amount, 0),
    ghost: invoicesFy.filter((i) => dateToISO(i.issueOn).startsWith(m)).reduce((s, i) => s + i.total, 0),
  }));

  const pipeline = STAGES.filter((s) => s !== "LOST" && s !== "CLOSED").map((s) => {
    const list = live.filter((d) => d.stage === s);
    return { stage: s, count: list.length, value: list.reduce((x, d) => x + d.amount, 0) };
  });
  const brandTotals = Object.values(
    booked.reduce<Record<string, { id: string; name: string; value: number }>>((acc, d) => {
      acc[d.brand.id] = acc[d.brand.id] ?? { id: d.brand.id, name: d.brand.name, value: 0 };
      acc[d.brand.id].value += d.amount;
      return acc;
    }, {}),
  )
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
  const topValue = Math.max(1, ...brandTotals.map((b) => b.value));

  const setup = [
    { done: Boolean(ws.legalName && ws.addressLine1 && ws.stateCode), label: "Add your business details", href: "/settings/business" },
    { done: Boolean(ws.bankAccountNumber || ws.upiId), label: "Add bank or UPI details for invoices", href: "/settings/invoicing" },
    { done: counts[1] > 0, label: "Add your first deal", href: "/deals/new" },
    { done: counts[0] > 0, label: "Issue your first invoice", href: "/invoices/new" },
  ];
  const setupDone = setup.filter((s) => s.done).length;
  const first = (ctx.user.name?.trim() || ctx.email).split(/[\s@]/)[0];
  const name = first.charAt(0).toUpperCase() + first.slice(1);

  const statusLine =
    live.length === 0
      ? "Your ledger is empty. Add a deal and the money math, due dates and reminders follow."
      : `${booked.length} brand deal${booked.length === 1 ? "" : "s"} on the books this year${overdue.length ? ` · ${overdue.length} overdue` : ""}${dueThisWeek.length ? ` · ${dueThisWeek.length} due this week` : ""}.`;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        eyebrow={
          <>
            <span className="tally text-paid" />
            {formatDay(today)} · FY {fy}
          </>
        }
        title={
          <>
            {greeting()}, <em>{name}.</em>
          </>
        }
        description={statusLine}
        actions={
          can(ctx.role, "write") && (
            <>
              <Button render={<Link href="/payments?record=1" />} variant="outline">
                <Wallet /> Record payment
              </Button>
              <Button render={<Link href="/deals/new" />}>
                <Plus /> New deal
              </Button>
            </>
          )
        }
      />

      {setupDone < setup.length && (
        <section className="bg-card relative overflow-hidden rounded-2xl border p-6 sm:p-7">
          <div aria-hidden className="bg-ruled pointer-events-none absolute inset-y-0 right-0 w-1/2 mask-[linear-gradient(to_left,black,transparent)]" />
          <div className="relative flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-md space-y-2">
              <div className="label-caps">
                Setup · {setupDone} of {setup.length}
              </div>
              <h2 className="headline text-2xl">
                Four steps to clean <em>books.</em>
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Your details go on every invoice. After that, each deal works out its own TDS, GST and due date.
              </p>
            </div>
            <ol className="w-full max-w-md space-y-2">
              {setup.map((s, i) => (
                <li key={s.label}>
                  <Link
                    href={s.href}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl border px-3.5 py-3 text-sm transition-colors",
                      s.done ? "bg-muted/40 text-muted-foreground" : "bg-background hover:border-foreground/30",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full font-mono text-[0.6875rem]",
                        s.done ? "bg-paid text-white" : "shadow-[inset_0_0_0_1px_var(--border)]",
                      )}
                    >
                      {s.done ? <Check className="size-3.5" /> : i + 1}
                    </span>
                    <span className={cn("flex-1", s.done && "line-through")}>{s.label}</span>
                    {!s.done && <ArrowRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5" />}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { k: "Locked deal value", v: lockedValue, sub: `${booked.length} deal${booked.length === 1 ? "" : "s"} this FY`, href: "/deals" },
          { k: "Net receivable", v: netReceivable, sub: "after agency fee and TDS", href: "/deals" },
          { k: "Received", v: received, sub: `${formatINR(tds)} TDS to claim`, href: "/payments", tone: "text-paid-ink" },
          {
            k: "Outstanding",
            v: outstanding,
            sub: overdue.length ? `${overdue.length} overdue` : "nothing late",
            href: overdue.length ? "/payments?status=OVERDUE" : "/payments",
            tone: overdue.length ? "text-late-ink" : undefined,
          },
        ].map((t) => (
          <Spotlight key={t.k} className="rounded-2xl" color="var(--brand)">
            <Link href={t.href} className="bg-card group flex h-full min-h-32 flex-col justify-between rounded-2xl border p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="label-caps">{t.k}</span>
                <ArrowUpRight className="text-muted-foreground size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
              <div>
                <div className={cn("text-[1.6rem] leading-none font-semibold tracking-tight sm:text-[2rem]", t.tone)}>
                  {formatINRCompact(t.v)}
                </div>
                <div className="text-muted-foreground mt-2 text-xs">{t.sub}</div>
              </div>
            </Link>
          </Spotlight>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Section
          className="lg:col-span-3"
          title="Needs your attention"
          action={
            <Link href="/reminders" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-medium">
              All reminders <ArrowUpRight className="size-3.5" />
            </Link>
          }
          bodyClassName="p-0 sm:p-0"
        >
          {attention.length === 0 ? (
            <div className="mx-5 mb-5 flex items-center gap-3 rounded-xl bg-[color-mix(in_oklch,var(--paid)_9%,transparent)] px-3.5 py-3 text-sm sm:mx-6 sm:mb-6">
              <CheckCircle2 className="text-paid size-5 shrink-0" />
              <span>
                <span className="font-medium">All clear.</span> <span className="text-muted-foreground">Nothing urgent is waiting on you.</span>
              </span>
            </div>
          ) : (
            <ul className="divide-y border-t">
              {attention.map((n) => (
                <li key={n.id}>
                  <Link href={n.href ?? "/reminders"} className="hover:bg-accent/50 flex items-start gap-3 px-5 py-3 transition-colors sm:px-6">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.severity === "CRITICAL" ? "bg-late" : "bg-due")} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm">
                        <span className="font-semibold">{n.subject}</span>{" "}
                        <span className={n.severity === "CRITICAL" ? "text-late-ink" : "text-due-ink"}>· {n.title}</span>
                      </span>
                      <span className="text-muted-foreground block truncate text-xs">{n.detail}</span>
                    </span>
                    {n.dueOn && <span className="figure text-muted-foreground shrink-0 text-xs">{formatDayShort(n.dueOn)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section className="lg:col-span-2" title="Next up" description="The coming two weeks." bodyClassName="p-0 sm:p-0">
          {upcoming.length === 0 ? (
            <p className="text-muted-foreground px-5 pb-6 text-sm sm:px-6">Nothing scheduled in the next two weeks.</p>
          ) : (
            <ol className="divide-y border-t">
              {upcoming.slice(0, 7).map((u, i) => (
                <li key={i}>
                  <Link href={u.href} className="hover:bg-accent/50 flex items-center gap-3 px-5 py-3 transition-colors sm:px-6">
                    <span className="figure w-14 shrink-0 text-xs">
                      <span className="text-foreground block">{formatDayShort(u.day)}</span>
                      <span className="text-muted-foreground">{diffDays(u.day, today) === 0 ? "today" : `in ${diffDays(u.day, today)}d`}</span>
                    </span>
                    <span className={cn("size-2 shrink-0 rounded-full", u.tone)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{u.title}</span>
                      <span className="text-muted-foreground block truncate text-xs">{u.sub}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Section>
      </div>

      <Section title="Money in, month by month" description={`FY ${fy}: what reached your bank against what you invoiced. Hover a month for figures.`}>
        <ColumnChart columns={columns} valueLabel="Received" ghostLabel="Invoiced" ariaLabel={`Received and invoiced by month, FY ${fy}`} thinLabels />
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section
          title="Pipeline"
          action={
            <Link href="/deals?view=board" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-medium">
              Board <ArrowUpRight className="size-3.5" />
            </Link>
          }
        >
          <ul className="space-y-2.5">
            {pipeline.map((p) => (
              <li key={p.stage} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2">
                  <span className="figure bg-muted grid h-6 min-w-6 place-items-center rounded-md px-1.5 text-xs">{p.count}</span>
                  {STAGE_LABEL[p.stage as Stage]}
                </span>
                <Money paise={p.value} className={cn("text-sm", p.value === 0 && "text-muted-foreground")} />
              </li>
            ))}
          </ul>
        </Section>
        <Section
          title="Top brands this year"
          action={
            <Link href="/brands" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-medium">
              All brands <ArrowUpRight className="size-3.5" />
            </Link>
          }
        >
          {brandTotals.length === 0 ? (
            <p className="text-muted-foreground text-sm">No booked deals yet.</p>
          ) : (
            <ul className="space-y-3">
              {brandTotals.map((b) => (
                <li key={b.id}>
                  <Link href={`/brands/${b.id}`} className="flex items-center gap-3">
                    <BrandMonogram name={b.name} className="size-7 rounded-lg text-[0.5625rem]" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-medium">{b.name}</span>
                        <Money paise={b.value} className="text-muted-foreground shrink-0 text-xs" />
                      </span>
                      <span className="bg-muted mt-1.5 block h-1 overflow-hidden rounded-full">
                        <span className="bg-chart-ink block h-full rounded-full" style={{ width: `${(b.value / topValue) * 100}%` }} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
