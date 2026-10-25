import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/page-header";
import { FilterTabs, FyPicker } from "@/components/list-toolbar";
import { Money, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  currentFY,
  dateToISO,
  diffDays,
  formatDay,
  formatMonth,
  fyMonths,
  fyQuarter,
  fyRange,
  instantToISO,
  isValidFY,
  recentFYs,
  todayISO,
} from "@/lib/dates";
import { applyBps, formatINR, formatPercent } from "@/lib/money";
import { deadlinesForFY, tdsVisibleFrom, TAX_KIND_LABEL } from "@/lib/tax-calendar";
import { taxSettingsOf } from "@/lib/server/notifications";
import { cn } from "@/lib/utils";
import { MarkFiledButton } from "./mark-filed";
import { AdvanceTaxPlan, TdsControls, UnmarkFiledButton } from "./tax-client";

export const metadata: Metadata = { title: "Tax & GST" };
export const dynamic = "force-dynamic";

const TABS = [
  { value: "calendar", label: "Deadlines" },
  { value: "gst", label: "GST" },
  { value: "tds", label: "TDS" },
  { value: "advance", label: "Advance tax" },
];

export default async function TaxPage({ searchParams }: { searchParams: Promise<{ tab?: string; fy?: string }> }) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const fy = sp.fy && isValidFY(sp.fy) ? sp.fy : currentFY();
  const tab = TABS.some((t) => t.value === sp.tab) ? sp.tab! : "calendar";
  const today = todayISO();
  const range = fyRange(fy);
  const inFy = { gte: new Date(`${range.start}T00:00:00Z`), lte: new Date(`${range.end}T00:00:00Z`) };
  const canTax = can(ctx.role, "tax");

  const [plan, filings] = await Promise.all([
    prisma.fyPlan.findUnique({ where: { workspaceId_fy: { workspaceId: ws.id, fy } } }),
    prisma.taxFiling.findMany({ where: { workspaceId: ws.id } }),
  ]);
  const filed = new Map(filings.map((f) => [`${f.kind}:${f.period}`, f]));
  const deadlines = deadlinesForFY(fy, taxSettingsOf(ws, plan?.presumptive ?? false));
  const open = deadlines.filter((d) => !filed.has(`${d.kind}:${d.period}`));
  const late = open.filter((d) => d.dueOn < today && d.dueOn >= instantToISO(ws.createdAt));
  const next = open.find((d) => d.dueOn >= today);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        eyebrow={<>Tax & GST · FY {fy}</>}
        title={
          <>
            Stay on the right side of <em>the taxman.</em>
          </>
        }
        description={
          next
            ? `Next up: ${next.title}, due ${formatDay(next.dueOn)} (${diffDays(next.dueOn, today) === 0 ? "today" : `in ${diffDays(next.dueOn, today)} days`}).${late.length ? ` ${late.length} past deadline${late.length === 1 ? "" : "s"} not marked filed.` : ""}`
            : "Every deadline for this year is marked done."
        }
        actions={<FyPicker fys={recentFYs(4)} current={fy} />}
      />
      <FilterTabs basePath="/tax" param="tab" current={tab} defaultValue="calendar" keep={{ fy: sp.fy }} tabs={TABS} />

      {tab === "calendar" && (
        <div className="space-y-4">
          {!ws.gstRegistered && (
            <p className="bg-muted/60 text-muted-foreground rounded-xl px-4 py-3 text-sm">
              You&apos;re not GST-registered, so only income-tax dates are listed. Registration is mandatory once your services cross ₹20 lakh a year (₹10 lakh in special category states).{" "}
              <Link href="/settings/business" className="text-foreground underline underline-offset-2">
                Update in Settings
              </Link>
            </p>
          )}
          <div className="bg-card overflow-hidden rounded-2xl border">
            <ul className="divide-y">
              {deadlines.map((d) => {
                const f = filed.get(`${d.kind}:${d.period}`);
                const left = diffDays(d.dueOn, today);
                const isLate = !f && left < 0;
                return (
                  <li key={`${d.kind}:${d.period}`} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5", isLate && "bg-late/[0.035]")}>
                    <div className="figure w-[4.75rem] shrink-0 text-xs">
                      <div className={cn(isLate ? "text-late-ink" : "text-foreground")}>{formatDay(d.dueOn).replace(/ \d{4}$/, "")}</div>
                      <div className="text-muted-foreground">{d.dueOn.slice(0, 4)}</div>
                    </div>
                    <div className="min-w-0 flex-1 basis-48">
                      <div className={cn("text-sm font-medium", f && "text-muted-foreground")}>{d.title}</div>
                      <div className="text-muted-foreground text-xs">{d.detail}</div>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      {f ? (
                        <>
                          <StatusPill tone="paid">
                            Done {formatDay(f.filedOn).replace(/ \d{4}$/, "")}
                            {f.amount ? ` · ${formatINR(f.amount)}` : ""}
                          </StatusPill>
                          {canTax && <UnmarkFiledButton kind={d.kind} period={d.period} />}
                        </>
                      ) : (
                        <>
                          <StatusPill tone={isLate ? "late" : left <= 10 ? "due" : "muted"} live={isLate}>
                            {isLate ? `Late ${-left}d` : left === 0 ? "Due today" : `In ${left}d`}
                          </StatusPill>
                          {canTax && (
                            <MarkFiledButton target={{ kind: d.kind, period: d.period, dueOn: d.dueOn, title: d.title }} today={today} size="xs" />
                          )}
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Standard due dates under the CGST Act and the Income-tax Act 2025. The government sometimes extends a deadline by notification: check the GST and income-tax portals, and your CA, before relying on a date.
          </p>
        </div>
      )}

      {tab === "gst" && <GstTab workspaceId={ws.id} fy={fy} inFy={inFy} />}
      {tab === "tds" && <TdsTab workspaceId={ws.id} inFy={inFy} today={today} canTax={canTax} />}
      {tab === "advance" && (
        <AdvanceTab
          fy={fy}
          estimate={plan?.estimatedTax ?? 0}
          presumptive={plan?.presumptive ?? false}
          deadlines={deadlines.filter((d) => d.kind === "ADVANCE_TAX")}
          filed={filed}
          today={today}
          canTax={canTax}
          tracked={ws.trackAdvanceTax}
        />
      )}
    </div>
  );
}

async function GstTab({ workspaceId, fy, inFy }: { workspaceId: string; fy: string; inFy: { gte: Date; lte: Date } }) {
  const [invoices, expenses] = await Promise.all([
    prisma.invoice.findMany({
      where: { workspaceId, status: { in: ["ISSUED", "SENT"] }, issueOn: inFy },
      select: { issueOn: true, taxable: true, cgst: true, sgst: true, igst: true, supplyType: true },
    }),
    prisma.expense.findMany({ where: { workspaceId, spentOn: inFy }, select: { spentOn: true, gstAmount: true } }),
  ]);
  const rows = fyMonths(fy).map((m) => {
    const inv = invoices.filter((i) => dateToISO(i.issueOn).startsWith(m));
    const exp = expenses.filter((e) => dateToISO(e.spentOn).startsWith(m));
    const taxable = inv.reduce((s, i) => s + i.taxable, 0);
    const exportTaxable = inv.filter((i) => i.supplyType === "EXPORT").reduce((s, i) => s + i.taxable, 0);
    const cgst = inv.reduce((s, i) => s + i.cgst, 0);
    const sgst = inv.reduce((s, i) => s + i.sgst, 0);
    const igst = inv.reduce((s, i) => s + i.igst, 0);
    const itc = exp.reduce((s, e) => s + e.gstAmount, 0);
    return { m, count: inv.length, taxable, exportTaxable, cgst, sgst, igst, out: cgst + sgst + igst, itc };
  });
  const tot = rows.reduce(
    (a, r) => ({ taxable: a.taxable + r.taxable, out: a.out + r.out, itc: a.itc + r.itc, cgst: a.cgst + r.cgst, sgst: a.sgst + r.sgst, igst: a.igst + r.igst }),
    { taxable: 0, out: 0, itc: 0, cgst: 0, sgst: 0, igst: 0 },
  );
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-[var(--border)] lg:grid-cols-4">
        {[
          { k: "Taxable value", v: tot.taxable, sub: "invoiced this FY" },
          { k: "Output GST", v: tot.out, sub: `CGST ${formatINR(tot.cgst)} · SGST ${formatINR(tot.sgst)} · IGST ${formatINR(tot.igst)}` },
          { k: "Input credit", v: tot.itc, sub: "GST on business expenses" },
          { k: "Net GST (estimate)", v: Math.max(0, tot.out - tot.itc), sub: "output minus eligible input" },
        ].map((t) => (
          <div key={t.k} className="bg-card min-w-0 p-4 sm:p-5">
            <div className="label-caps">{t.k}</div>
            <Money paise={t.v} className="mt-2 block text-xl font-medium" />
            <div className="text-muted-foreground mt-1 truncate text-xs">{t.sub}</div>
          </div>
        ))}
      </section>
      <Section
        title="Month by month"
        description="From invoices you issued (by invoice date) and GST on expenses you logged. Use it to cross-check GSTR-1 and GSTR-3B."
        action={
          <Button render={<a href={`/api/export/gstr1?fy=${fy}`} />} variant="outline" size="sm">
            <Download /> GSTR-1 CSV
          </Button>
        }
        bodyClassName="p-0 sm:p-0"
      >
        <div tabIndex={0} role="region" aria-label="GST month by month" className="focus-visible:ring-ring/30 overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-inset">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="border-y">
                {["Month", "Invoices", "Taxable", "CGST", "SGST", "IGST", "Input credit", "Net"].map((h, i) => (
                  <th key={h} className={cn("label-caps h-9 px-3 font-medium", i === 0 ? "pl-5 text-left" : "text-right", i === 7 && "pr-5")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.m} className={cn("border-b last:border-0", r.count === 0 && r.itc === 0 && "text-muted-foreground")}>
                  <td className="py-2.5 pr-3 pl-5 whitespace-nowrap">{formatMonth(r.m)}</td>
                  <td className="figure px-3 text-right">{r.count || "-"}</td>
                  <td className="figure px-3 text-right">{r.taxable ? formatINR(r.taxable) : "-"}</td>
                  <td className="figure px-3 text-right">{r.cgst ? formatINR(r.cgst) : "-"}</td>
                  <td className="figure px-3 text-right">{r.sgst ? formatINR(r.sgst) : "-"}</td>
                  <td className="figure px-3 text-right">{r.igst ? formatINR(r.igst) : "-"}</td>
                  <td className="figure px-3 text-right">{r.itc ? formatINR(r.itc) : "-"}</td>
                  <td className="figure py-2.5 pr-5 pl-3 text-right font-medium">{r.out || r.itc ? formatINR(r.out - r.itc) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <p className="text-muted-foreground text-xs leading-relaxed">
        Estimates only. Input credit eligibility depends on the expense (blocked credits under s.17(5) don&apos;t count), and on the supplier filing their own return. Confirm against GSTR-2B before claiming.
      </p>
    </div>
  );
}

async function TdsTab({ workspaceId, inFy, today, canTax }: { workspaceId: string; inFy: { gte: Date; lte: Date }; today: string; canTax: boolean }) {
  const payments = await prisma.payment.findMany({
    where: { workspaceId, tdsDeducted: { gt: 0 }, receivedOn: inFy },
    include: { deal: { select: { id: true, title: true, brand: { select: { name: true } } } }, invoice: { select: { number: true } } },
    orderBy: { receivedOn: "asc" },
  });
  const total = payments.reduce((s, p) => s + p.tdsDeducted, 0);
  const confirmed = payments.filter((p) => p.tdsStatus === "CONFIRMED").reduce((s, p) => s + p.tdsDeducted, 0);
  const mismatch = payments.filter((p) => p.tdsStatus === "MISMATCH").length;
  const quarters = [1, 2, 3, 4].map((q) => ({ q, rows: payments.filter((p) => fyQuarter(dateToISO(p.receivedOn)) === q) }));

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-[var(--border)] lg:grid-cols-4">
        {[
          { k: "TDS deducted", v: <Money paise={total} />, sub: "claimable in your return" },
          { k: "Confirmed", v: <Money paise={confirmed} tone={confirmed ? "pos" : undefined} />, sub: "shows in Form 168" },
          { k: "To check", v: <Money paise={total - confirmed} />, sub: "pending or mismatched" },
          { k: "Mismatches", v: <span className="figure">{mismatch}</span>, sub: "chase the brand to file" },
        ].map((t) => (
          <div key={t.k} className="bg-card p-4 sm:p-5">
            <div className="label-caps">{t.k}</div>
            <div className="mt-2 text-xl font-medium">{t.v}</div>
            <div className="text-muted-foreground mt-1 text-xs">{t.sub}</div>
          </div>
        ))}
      </section>
      {payments.length === 0 ? (
        <p className="bg-card text-muted-foreground rounded-2xl border px-5 py-10 text-center text-sm">
          No TDS recorded this year. When you record a payment, enter the TDS the brand held back and it appears here.
        </p>
      ) : (
        quarters
          .filter((q) => q.rows.length > 0)
          .map(({ q, rows }) => {
            const visible = tdsVisibleFrom(dateToISO(rows[0].receivedOn));
            return (
              <Section
                key={q}
                title={`Q${q} · ${["Apr-Jun", "Jul-Sep", "Oct-Dec", "Jan-Mar"][q - 1]}`}
                description={
                  today < visible
                    ? `Brands file this quarter's TDS return by ${formatDay(addDays(visible, -7))}. Check Form 168 from ${formatDay(visible)}.`
                    : `Should be visible in Form 168 (formerly 26AS) now. Tick each one off.`
                }
                bodyClassName="p-0 sm:p-0"
              >
                <ul className="divide-y border-t">
                  {rows.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm">
                      <span className="figure w-20 text-xs">{formatDay(p.receivedOn).replace(/ \d{4}$/, "")}</span>
                      <Link href={`/deals/${p.deal.id}`} className="min-w-0 flex-1 basis-40 hover:underline">
                        <span className="font-medium">{p.deal.brand.name}</span>
                        <span className="text-muted-foreground block truncate text-xs">
                          {p.invoice?.number ?? "Advance"} · {p.deal.title}
                        </span>
                      </Link>
                      <Money paise={p.tdsDeducted} className="w-24 text-right" />
                      <div className="ml-auto">
                        <TdsControls paymentId={p.id} status={p.tdsStatus} certificate={p.tdsCertificate} canEdit={canTax} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Section>
            );
          })
      )}
      <p className="text-muted-foreground text-xs leading-relaxed">
        Form 168 replaced Form 26AS under the Income-tax Act 2025. TDS a brand deducted but didn&apos;t deposit won&apos;t show there, and you can&apos;t claim it until it does.
      </p>
    </div>
  );
}

function AdvanceTab({
  fy,
  estimate,
  presumptive,
  deadlines,
  filed,
  today,
  canTax,
  tracked,
}: {
  fy: string;
  estimate: number;
  presumptive: boolean;
  deadlines: ReturnType<typeof deadlinesForFY>;
  filed: Map<string, { amount: number | null; filedOn: Date }>;
  today: string;
  canTax: boolean;
  tracked: boolean;
}) {
  // Cumulative amount paid up to and including each instalment.
  const paidBy = deadlines.map((_, i) =>
    deadlines.slice(0, i + 1).reduce((s, x) => s + (filed.get(`${x.kind}:${x.period}`)?.amount ?? 0), 0),
  );
  return (
    <div className="space-y-4">
      <Section title="Your estimate" description="Advance tax applies when your tax for the year, after TDS, is ₹10,000 or more.">
        <AdvanceTaxPlan fy={fy} estimate={estimate} presumptive={presumptive} canEdit={canTax} />
      </Section>
      {!tracked && <p className="text-muted-foreground text-sm">Advance-tax reminders are off in Settings.</p>}
      <div className="bg-card overflow-hidden rounded-2xl border">
        <ul className="divide-y">
          {deadlines.map((d, i) => {
            const f = filed.get(`${d.kind}:${d.period}`);
            const due = applyBps(estimate, d.cumulativeBps ?? 10_000);
            const short = Math.max(0, due - paidBy[i]);
            const isLate = !f && d.dueOn < today;
            return (
              <li key={d.period} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4", isLate && "bg-late/[0.035]")}>
                <div className="min-w-0 flex-1 basis-48">
                  <div className="text-sm font-medium">{d.title}</div>
                  <div className="text-muted-foreground text-xs">
                    By {formatDay(d.dueOn)} · {formatPercent(d.cumulativeBps ?? 10_000)} of the year cumulatively
                  </div>
                </div>
                <div className="text-right text-sm">
                  <div className="figure">{estimate ? formatINR(due) : "-"}</div>
                  <div className="text-muted-foreground text-xs">due by then</div>
                </div>
                <div className="text-right text-sm">
                  <div className={cn("figure", short > 0 && estimate ? "text-late-ink" : "")}>{estimate ? formatINR(short) : "-"}</div>
                  <div className="text-muted-foreground text-xs">still to pay</div>
                </div>
                <div className="ml-auto">
                  {f ? (
                    <StatusPill tone="paid">Paid {f.amount ? formatINR(f.amount) : ""}</StatusPill>
                  ) : canTax ? (
                    <MarkFiledButton target={{ kind: d.kind, period: d.period, dueOn: d.dueOn, title: d.title }} today={today} size="xs" label="Mark paid" />
                  ) : (
                    <StatusPill tone={isLate ? "late" : "muted"}>{isLate ? "Late" : "Upcoming"}</StatusPill>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">
        Interest of 1% a month applies to shortfalls (s.424 and s.425 of the Income-tax Act 2025). Presumptive taxpayers can pay the whole year&apos;s tax by 15 March. Your CA can confirm which applies to you. {TAX_KIND_LABEL.ADVANCE_TAX} instalments are paid by challan on the income-tax portal.
      </p>
    </div>
  );
}
