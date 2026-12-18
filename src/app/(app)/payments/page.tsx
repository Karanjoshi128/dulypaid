import type { Metadata } from "next";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { EmptyState, PageHeader, Section } from "@/components/page-header";
import { FilterTabs, ListToolbar } from "@/components/list-toolbar";
import { BrandMonogram, Money, PayStatusPill } from "@/components/bits";
import { ColumnChart, type Column } from "@/components/column-chart";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  currentFY,
  dateToISO,
  diffDays,
  formatDay as fmtDay,
  formatDayShort as fmtDayShort,
  fyRange,
  isValidFY,
  recentFYs,
  todayISO,
} from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { PAYMENT_MODE_LABEL } from "@/lib/labels";
import { invoicePayStatus, type PayStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import { RecordPaymentButton, type PayableOption } from "./record-payment";
import { PaymentRowMenu } from "./payment-row-menu";

export const metadata: Metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

// en-IN writes September as "Sept"; the app uses three letters everywhere.
const formatDay = (v: string | Date | null) => fmtDay(v).replace("Sept", "Sep");
const formatDayShort = (v: string | Date | null) => fmtDayShort(v).replace("Sept", "Sep");
/** KPI tiles show whole rupees. */
const wholeRupees = (paise: number) => Math.round(paise / 100) * 100;

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; fy?: string; q?: string; record?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  const today = todayISO();
  const lead = ctx.workspace.reminderLeadDays;
  const fy = sp.fy && isValidFY(sp.fy) ? sp.fy : currentFY();
  const range = fyRange(fy);
  const canWrite = can(ctx.role, "write");

  const [open, received] = await Promise.all([
    prisma.invoice.findMany({
      where: { workspaceId: ctx.workspaceId, status: { in: ["ISSUED", "SENT"] }, paidAt: null },
      include: {
        brand: { select: { name: true } },
        deal: { select: { id: true, title: true } },
        payments: { select: { tdsDeducted: true } },
      },
      orderBy: [{ dueOn: "asc" }],
    }),
    prisma.payment.findMany({
      where: {
        workspaceId: ctx.workspaceId,
        receivedOn: { gte: new Date(`${range.start}T00:00:00Z`), lte: new Date(`${range.end}T00:00:00Z`) },
        ...(sp.q?.trim() ? { deal: { brand: { name: { contains: sp.q.trim(), mode: "insensitive" as const } } } } : {}),
      },
      include: {
        deal: { select: { id: true, title: true, brand: { select: { name: true } } } },
        invoice: { select: { id: true, number: true, total: true, settled: true, tdsExpected: true } },
      },
      orderBy: { receivedOn: "desc" },
    }),
  ]);

  const rows = open.map((i) => {
    const outstanding = Math.max(0, i.total - i.settled);
    const tdsSoFar = i.payments.reduce((s, p) => s + p.tdsDeducted, 0);
    const tdsRemaining = Math.max(0, Math.min(i.tdsExpected - tdsSoFar, outstanding));
    const dueOn = dateToISO(i.dueOn);
    return {
      id: i.id,
      number: i.number,
      brand: i.brand.name,
      deal: i.deal,
      dueOn,
      outstanding,
      tdsRemaining,
      expectedBank: outstanding - tdsRemaining,
      status: invoicePayStatus({ total: i.total, settled: i.settled, dueOn }, today, lead) as PayStatus,
      days: dueOn ? diffDays(dueOn, today) : null,
    };
  });

  const tabs = [
    { value: "all", label: "All open", match: () => true },
    { value: "OVERDUE", label: "Overdue", match: (r: (typeof rows)[number]) => r.status === "OVERDUE", tone: "late" as const },
    { value: "DUE_SOON", label: "Due soon", match: (r: (typeof rows)[number]) => r.status === "DUE_SOON", tone: "due" as const },
    { value: "LATER", label: "Later", match: (r: (typeof rows)[number]) => r.status === "AWAITING" || r.status === "PARTIAL" },
  ];
  const status = tabs.some((t) => t.value === sp.status) ? sp.status! : "all";
  const shown = rows.filter(tabs.find((t) => t.value === status)!.match);

  // Every figure in the strip is on one basis: what lands in your bank (invoice balance less
  // the TDS the brand still deducts). The invoice balance incl. GST shows per row.
  const toCome = rows.reduce((s, r) => s + r.expectedBank, 0);
  const overdue = rows.filter((r) => r.status === "OVERDUE");
  const overdueSum = overdue.reduce((s, r) => s + r.expectedBank, 0);
  const in30 = rows.filter((r) => r.dueOn && r.dueOn >= today && r.dueOn <= addDays(today, 30)).reduce((s, r) => s + r.expectedBank, 0);
  const receivedFy = received.reduce((s, p) => s + p.amount, 0);
  const tdsFy = received.reduce((s, p) => s + p.tdsDeducted, 0);

  // Cash-flow forecast: what should land each week, plus everything already late.
  const weeks: Column[] = [
    { key: "late", label: "Late", title: "Already overdue", value: overdueSum, tone: "late", note: `${overdue.length} invoice${overdue.length === 1 ? "" : "s"}` },
    ...Array.from({ length: 8 }, (_, w) => {
      const from = addDays(today, w * 7);
      const to = addDays(today, w * 7 + 6);
      const inWeek = rows.filter((r) => r.dueOn && r.dueOn >= from && r.dueOn <= to);
      return {
        key: `w${w}`,
        label: w === 0 ? "This wk" : formatDayShort(from),
        title: `${formatDayShort(from)} to ${formatDayShort(to)}`,
        value: inWeek.reduce((s, r) => s + r.expectedBank, 0),
        note: inWeek.length ? inWeek.map((r) => r.brand).slice(0, 3).join(", ") : "Nothing due",
      };
    }),
  ];

  const payable: PayableOption[] = rows
    .filter((r) => r.deal)
    .map((r) => ({
      invoiceId: r.id,
      dealId: r.deal!.id,
      label: `${r.number} · ${r.brand}`,
      outstanding: r.outstanding,
      tdsRemaining: r.tdsRemaining,
    }));

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        eyebrow="Payments"
        title={
          <>
            Money owed, <em>money in.</em>
          </>
        }
        description={
          rows.length
            ? `${formatINR(wholeRupees(toCome))} still to land in your bank from ${rows.length} invoice${rows.length === 1 ? "" : "s"}${overdue.length ? `, ${overdue.length} overdue` : ""}.`
            : "Nothing outstanding. Every issued invoice is settled."
        }
        actions={canWrite && <RecordPaymentButton options={payable} today={today} variant="default" defaultOpen={sp.record === "1"} />}
      />

      <section aria-labelledby="pay-basis" className="space-y-2.5">
        <p id="pay-basis" className="text-muted-foreground text-xs font-semibold">
          Lands in your bank: invoice total incl. GST, less TDS
        </p>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-[var(--border)] lg:grid-cols-4">
          {[
            { k: "Still to come", v: toCome, sub: `${rows.length} open invoice${rows.length === 1 ? "" : "s"}` },
            { k: "Overdue", v: overdueSum, sub: `${overdue.length} invoice${overdue.length === 1 ? "" : "s"} late`, tone: overdueSum > 0 ? ("neg" as const) : undefined },
            { k: "Next 30 days", v: in30, sub: "due by " + formatDayShort(addDays(today, 30)) },
            { k: `Received · FY ${fy}`, v: receivedFy, sub: tdsFy > 0 ? `plus ${formatINR(wholeRupees(tdsFy))} TDS to claim` : "no TDS deducted", tone: "pos" as const },
          ].map((t) => (
            <div key={t.k} className="bg-card p-4 sm:p-5">
              <div className="label-caps">{t.k}</div>
              <Money paise={wholeRupees(t.v)} tone={t.v > 0 ? t.tone : undefined} className="mt-2 block text-xl font-medium sm:text-2xl" />
              <div className="text-muted-foreground mt-1 text-xs">{t.sub}</div>
            </div>
          ))}
        </div>
      </section>

      <Section title="Cash-flow forecast" description="What should land in your bank each week, after TDS. Tap or point at a column for the brands.">
        <ColumnChart
          columns={weeks}
          valueLabel="Expected"
          ariaLabel="Expected bank credits by week"
          emptyNote="Nothing is late and nothing falls due in the next eight weeks."
          thinLabels
        />
      </Section>

      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-[0.9375rem] font-semibold tracking-tight">Receivables</h2>
        </div>
        <FilterTabs
          basePath="/payments"
          current={status}
          tabs={tabs.map((t) => ({ value: t.value, label: t.label, count: rows.filter(t.match).length, tone: t.tone }))}
        />
        {shown.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">Nothing here.</p>
        ) : (
          <div className="bg-card overflow-hidden rounded-2xl border">
            <ul className="@container divide-y">
              {shown.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/invoices/${r.id}`}
                    className={cn(
                      "hover:bg-accent/50 grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors sm:px-5 @4xl:grid-cols-[2.25rem_minmax(0,1fr)_10rem_9rem_9rem_8.5rem]",
                      r.status === "OVERDUE" && "bg-late/[0.035]",
                    )}
                  >
                    <BrandMonogram name={r.brand} className="size-9 rounded-lg text-[0.625rem] @max-4xl:row-span-2" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{r.brand}</div>
                      <div className="text-muted-foreground figure truncate text-xs">
                        {r.number}
                        {r.deal ? ` · ${r.deal.title}` : ""}
                      </div>
                    </div>
                    <div className={cn("figure hidden text-xs @4xl:block", r.status === "OVERDUE" ? "text-late-ink" : "text-muted-foreground")}>
                      {r.dueOn ? formatDay(r.dueOn) : "-"}
                      {r.days !== null && (
                        <span className="block">{r.days < 0 ? `${-r.days} days late` : r.days === 0 ? "due today" : `in ${r.days} days`}</span>
                      )}
                    </div>
                    <div className="hidden text-right @4xl:block">
                      <Money paise={r.outstanding} className="text-sm" />
                      <div className="text-muted-foreground text-[0.6875rem]">left on invoice, incl. GST</div>
                    </div>
                    <div className="text-right">
                      <Money paise={r.expectedBank} className="text-sm font-medium" />
                      <div className="text-muted-foreground text-[0.6875rem]">lands in your bank</div>
                    </div>
                    <div className="flex justify-end @max-4xl:col-start-2 @max-4xl:col-end-4 @max-4xl:justify-between">
                      <span className={cn("figure text-xs @4xl:hidden", r.status === "OVERDUE" ? "text-late-ink" : "text-muted-foreground")}>
                        {r.dueOn ? `due ${formatDayShort(r.dueOn)}` : ""}
                      </span>
                      <PayStatusPill status={r.status} daysLate={r.days !== null && r.days < 0 ? -r.days : undefined} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[0.9375rem] font-semibold tracking-tight">Received</h2>
            <p className="text-muted-foreground text-xs">Every credit this financial year, with the TDS held back.</p>
          </div>
        </div>
        <ListToolbar placeholder="Search brand" fys={recentFYs(5)} currentFy={fy} allowAllFy={false} />
        {received.length === 0 ? (
          <EmptyState icon={Wallet} title="Nothing received yet." body="Record payments as they reach your bank. Each one settles its invoice and starts the TDS check." />
        ) : (
          <div className="bg-card overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[42rem] text-sm">
              <thead>
                <tr className="border-b">
                  {["Date", "Brand", "Invoice", "Credited", "TDS", "Mode", ""].map((h, i) => (
                    <th key={i} className={cn("label-caps h-10 px-3 font-medium", i >= 3 && i <= 4 ? "text-right" : "text-left", i === 0 && "pl-5")}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {received.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="figure py-3 pr-3 pl-5 text-xs">{formatDay(p.receivedOn)}</td>
                    <td className="px-3">
                      <Link href={`/deals/${p.deal.id}`} className="font-medium hover:underline">
                        {p.deal.brand.name}
                      </Link>
                      <div className="text-muted-foreground max-w-[14rem] truncate text-xs">{p.deal.title}</div>
                    </td>
                    <td className="figure px-3 text-xs">
                      {p.invoice ? (
                        <Link href={`/invoices/${p.invoice.id}`} className="hover:underline">
                          {p.invoice.number}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">Advance</span>
                      )}
                    </td>
                    <td className="px-3 text-right">
                      <Money paise={p.amount} tone="pos" />
                    </td>
                    <td className="px-3 text-right">
                      {p.tdsDeducted > 0 ? <Money paise={p.tdsDeducted} /> : <span className="text-muted-foreground">-</span>}
                    </td>
                    <td className="text-muted-foreground px-3 text-xs">
                      {PAYMENT_MODE_LABEL[p.mode].split(" (")[0]}
                      {p.reference && <div className="figure max-w-[9rem] truncate">{p.reference}</div>}
                    </td>
                    <td className="w-10 pr-3 text-right">
                      {canWrite && (
                        <PaymentRowMenu
                          today={today}
                          option={{
                            invoiceId: p.invoice?.id ?? null,
                            dealId: p.deal.id,
                            label: p.invoice?.number ?? "Advance",
                            outstanding: p.invoice ? Math.max(0, p.invoice.total - p.invoice.settled) : 0,
                            tdsRemaining: 0,
                          }}
                          draft={{
                            id: p.id,
                            key: p.invoice?.id ?? `deal:${p.deal.id}`,
                            receivedOn: dateToISO(p.receivedOn),
                            amount: p.amount,
                            tdsDeducted: p.tdsDeducted,
                            mode: p.mode,
                            reference: p.reference ?? "",
                            notes: p.notes ?? "",
                          }}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
