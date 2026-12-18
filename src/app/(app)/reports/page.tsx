import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/page-header";
import { FyPicker } from "@/components/list-toolbar";
import { BrandMonogram, Money } from "@/components/bits";
import { ColumnChart } from "@/components/column-chart";
import { PlatformIcon } from "@/components/platform-icons";
import { pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentFY, dateToISO, formatMonthShort, fyMonths, fyQuarter, fyRange, isValidFY, recentFYs } from "@/lib/dates";
import { formatINR as fmtINR } from "@/lib/money";
import { PLATFORM_LABEL, type PlatformId } from "@/lib/labels";

export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

/** A year-end summary: whole rupees throughout (the exports keep the paise). */
const formatINR = (paise: number) => fmtINR(Math.round(paise / 100) * 100);

const EXPORTS = [
  { kind: "invoices", label: "Invoices register", hint: "Every invoice with GST split and settlement" },
  { kind: "gstr1", label: "GSTR-1 working", hint: "B2B, B2C and export rows for your return" },
  { kind: "payments", label: "Payments and TDS", hint: "Bank credits, TDS by brand PAN, Form 16A status" },
  { kind: "expenses", label: "Expenses", hint: "With GST input amounts" },
  { kind: "deals", label: "Deals", hint: "Locked value, agency fee, net receivable" },
  { kind: "affiliate", label: "Affiliate earnings", hint: "By program and month" },
];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ fy?: string }> }) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const fy = sp.fy && isValidFY(sp.fy) ? sp.fy : currentFY();
  const range = fyRange(fy);
  const inFy = { gte: new Date(`${range.start}T00:00:00Z`), lte: new Date(`${range.end}T00:00:00Z`) };

  const [invoices, payments, expenses, barter, earnings, deals] = await Promise.all([
    prisma.invoice.findMany({
      where: { workspaceId: ws.id, status: { in: ["ISSUED", "SENT"] }, issueOn: inFy },
      select: { issueOn: true, taxable: true, cgst: true, sgst: true, igst: true, total: true, settled: true, brand: { select: { id: true, name: true } } },
    }),
    prisma.payment.findMany({ where: { workspaceId: ws.id, receivedOn: inFy }, select: { receivedOn: true, amount: true, tdsDeducted: true } }),
    prisma.expense.findMany({ where: { workspaceId: ws.id, spentOn: inFy }, select: { amount: true, gstAmount: true } }),
    prisma.deal.findMany({ where: { workspaceId: ws.id, isBarter: true, bookedOn: inFy, stage: { not: "LOST" } }, select: { amount: true } }),
    prisma.affiliateEarning.findMany({ where: { workspaceId: ws.id, month: inFy, status: { in: ["APPROVED", "PAID"] } }, select: { amount: true, month: true } }),
    prisma.deal.findMany({ where: { workspaceId: ws.id, bookedOn: inFy, stage: { notIn: ["LOST", "INBOUND", "NEGOTIATING"] } }, select: { amount: true, platforms: true } }),
  ]);

  const invoicedTaxable = invoices.reduce((s, i) => s + i.taxable, 0);
  const barterValue = barter.reduce((s, d) => s + d.amount, 0);
  const affiliate = earnings.reduce((s, e) => s + e.amount, 0);
  const gross = invoicedTaxable + barterValue + affiliate;
  const spent = expenses.reduce((s, e) => s + (ws.gstRegistered ? e.amount - e.gstAmount : e.amount), 0);
  const tds = payments.reduce((s, p) => s + p.tdsDeducted, 0);
  const received = payments.reduce((s, p) => s + p.amount, 0);

  // Only the parts that exist: "₹0 barter · ₹0 affiliate" is noise.
  const grossParts =
    [
      `${formatINR(invoicedTaxable)} invoiced`,
      barterValue > 0 ? `${formatINR(barterValue)} barter` : null,
      affiliate > 0 ? `${formatINR(affiliate)} affiliate` : null,
    ]
      .filter(Boolean)
      .join(" · ");

  const months = fyMonths(fy);
  const columns = months.map((m) => ({
    key: m,
    label: formatMonthShort(m),
    title: `${formatMonthShort(m)} ${m.slice(0, 4)}`,
    value:
      invoices.filter((i) => dateToISO(i.issueOn).startsWith(m)).reduce((s, i) => s + i.taxable, 0) +
      earnings.filter((e) => dateToISO(e.month).startsWith(m)).reduce((s, e) => s + e.amount, 0),
  }));

  const brands = Object.values(
    invoices.reduce<Record<string, { id: string; name: string; taxable: number; total: number; settled: number }>>((acc, i) => {
      const b = (acc[i.brand.id] ??= { id: i.brand.id, name: i.brand.name, taxable: 0, total: 0, settled: 0 });
      b.taxable += i.taxable;
      b.total += i.total;
      b.settled += i.settled;
      return acc;
    }, {}),
  ).sort((a, b) => b.taxable - a.taxable);

  const platforms = Object.entries(
    deals.reduce<Record<string, number>>((acc, d) => {
      const list = d.platforms.length ? d.platforms : ["OTHER"];
      for (const p of list) acc[p] = (acc[p] ?? 0) + Math.round(d.amount / list.length);
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxPlatform = Math.max(1, ...platforms.map(([, v]) => v));

  const quarters = [1, 2, 3, 4].map((q) => ({
    q,
    taxable: invoices.filter((i) => fyQuarter(dateToISO(i.issueOn)) === q).reduce((s, i) => s + i.taxable, 0),
    tds: payments.filter((p) => fyQuarter(dateToISO(p.receivedOn)) === q).reduce((s, p) => s + p.tdsDeducted, 0),
  }));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow={<>Reports · FY {fy}</>}
        title={
          <>
            The year, <em>in numbers.</em>
          </>
        }
        description="Income on an accrual basis (by invoice date), with barter and affiliate income included. Hand the CA pack to your accountant at year end."
        actions={<FyPicker fys={recentFYs(4)} current={fy} />}
      />

      <section aria-labelledby="report-basis" className="space-y-2.5">
        <p id="report-basis" className="text-muted-foreground text-xs font-semibold">
          Income excl. GST, by invoice date. GST you collect is not your income.
        </p>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-[var(--border)] lg:grid-cols-4">
          {[
            { k: "Gross receipts", v: gross, sub: grossParts },
            { k: "Expenses", v: spent, sub: ws.gstRegistered ? "excl. GST you can claim" : "incl. GST" },
            { k: "Profit before tax", v: gross - spent, sub: "an estimate, not advice" },
            { k: "TDS credit", v: tds, sub: `${formatINR(received)} reached your bank` },
          ].map((t) => (
            <div key={t.k} className="bg-card min-w-0 p-4 sm:p-5">
              <div className="label-caps">{t.k}</div>
              <Money paise={Math.round(t.v / 100) * 100} className="mt-2 block text-xl font-medium sm:text-2xl" />
              <div className="text-muted-foreground mt-1 line-clamp-2 text-xs">{t.sub}</div>
            </div>
          ))}
        </div>
      </section>

      <Section title="Income by month" description="Taxable value invoiced (excl. GST) plus approved affiliate earnings. Tap or point at a month for figures.">
        <ColumnChart
          columns={columns}
          valueLabel="Income"
          ariaLabel={`Income by month, FY ${fy}`}
          emptyNote={`No invoices or affiliate earnings in FY ${fy}.`}
          thinLabels
        />
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section
          title="By brand"
          description="Invoiced this FY, excl. GST and after any agency cut. The dashboard's Top brands shows deal value, before both."
          bodyClassName="p-0 sm:p-0"
        >
          {brands.length === 0 ? (
            <p className="text-muted-foreground px-5 pb-6 text-sm sm:px-6">No invoices this year.</p>
          ) : (
            <ul className="divide-y border-t">
              {brands.map((b) => (
                <li key={b.id}>
                  <Link href={`/brands/${b.id}`} className="hover:bg-accent/50 flex items-center gap-3 px-5 py-3 sm:px-6">
                    <BrandMonogram name={b.name} className="size-7 rounded-lg text-[0.5625rem]" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{b.name}</span>
                    <span className="text-right">
                      <Money paise={Math.round(b.taxable / 100) * 100} className="text-sm" />
                      <span className="text-muted-foreground block text-[0.6875rem]">
                        {b.total - b.settled > 100 ? `${formatINR(b.total - b.settled)} still owed, incl. GST` : "settled"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <div className="space-y-4">
          <Section title="By platform" description="Booked deal value, split evenly across a deal's platforms.">
            {platforms.length === 0 ? (
              <p className="text-muted-foreground text-sm">No booked deals this year.</p>
            ) : (
              <ul className="space-y-3">
                {platforms.map(([p, v]) => (
                  <li key={p}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2">
                        <PlatformIcon platform={p} className="size-3.5" />
                        {PLATFORM_LABEL[p as PlatformId] ?? p}
                      </span>
                      <Money paise={Math.round(v / 100) * 100} className="text-muted-foreground text-xs" />
                    </div>
                    <div className="bg-muted mt-1.5 h-1 overflow-hidden rounded-full">
                      <div className="bg-chart-ink h-full rounded-full" style={{ width: `${(v / maxPlatform) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="By quarter">
            <div className="@container">
              <div className="grid grid-cols-2 gap-2 @md:grid-cols-4">
                {quarters.map((q) => (
                  <div key={q.q} className="bg-muted/40 rounded-xl p-3">
                    <div className="label-caps">Q{q.q}</div>
                    <div className="figure mt-1 truncate text-sm font-medium">{formatINR(q.taxable)}</div>
                    <div className="text-muted-foreground truncate text-[0.6875rem]">TDS {formatINR(q.tds)}</div>
                  </div>
                ))}
              </div>
            </div>
          </Section>
        </div>
      </div>

      <Section
        title="CA pack"
        description="Everything your accountant asks for at return time, as spreadsheets that open in Excel."
        action={<FileSpreadsheet className="text-muted-foreground size-5" />}
      >
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {EXPORTS.map((x) => (
            <li key={x.kind}>
              <a
                href={`/api/export/${x.kind}?fy=${fy}`}
                className="hover:border-foreground/25 hover:bg-accent/40 flex items-start gap-3 rounded-xl border p-3.5 transition-colors"
              >
                <Download className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{x.label}</span>
                  <span className="text-muted-foreground block text-xs">{x.hint}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <Button render={<Link href="/tax?tab=gst" />} variant="ghost" size="sm">
            See the GST summary
          </Button>
        </div>
      </Section>
    </div>
  );
}
