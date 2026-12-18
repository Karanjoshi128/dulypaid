import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { stateName } from "@/lib/gst";
import { formatINR } from "@/lib/money";
import { currentFY, dateToISO, formatDay, fyOf, fyRange, isValidFY, recentFYs, todayISO } from "@/lib/dates";
import { PAYMENT_MODE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { buildLedger, type LedgerRow } from "./ledger";
import { StatementControls } from "./statement-controls";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ctx = await pageCtx();
  const b = await prisma.brand.findFirst({ where: { id, workspaceId: ctx.workspaceId }, select: { name: true } });
  return { title: b ? `Statement of account: ${b.name}` : "Statement of account" };
}

// The app shell (top bar, section tabs, mobile tab bar, toasts) has no place on
// paper. Every chrome element is a <header> or <nav>; the statement uses neither.
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 12mm; }
  html, body, .bg-background { background: #fff !important; }
  body header, body nav, [data-sonner-toaster], nextjs-portal { display: none !important; }
  main { max-width: none !important; padding: 0 !important; margin: 0 !important; }
  .statement-doc { print-color-adjust: exact; -webkit-print-color-adjust: exact; color: #1b120c !important; }
  .statement-doc * { border-color: #d6cdc1 !important; }
  .statement-doc .text-muted-foreground { color: #5c5048 !important; }
  .statement-doc tr { break-inside: avoid; }
  .statement-doc thead { display: table-header-group; }
}
`;

function money(paise: number): string {
  return formatINR(paise, { paise: true });
}

function Party({
  label,
  name,
  legalName,
  gstin,
  pan,
  address,
  state,
}: {
  label: string;
  name: string;
  legalName: string | null;
  gstin: string | null;
  pan: string | null;
  address: string | null;
  state: string | null;
}) {
  return (
    <div className="min-w-0">
      <div className="label-caps">{label}</div>
      <div className="mt-1.5 text-[0.9375rem] font-bold break-words">{legalName || name}</div>
      {legalName && legalName !== name && <div className="text-muted-foreground text-sm">{name}</div>}
      {address && <div className="text-muted-foreground mt-1 text-sm whitespace-pre-line">{address}</div>}
      {state && <div className="text-muted-foreground text-sm">{state}</div>}
      <dl className="mt-2 space-y-0.5 text-sm">
        <div className="flex gap-2">
          <dt className="text-muted-foreground w-14 shrink-0">GSTIN</dt>
          <dd className="figure break-all">{gstin || "Not registered"}</dd>
        </div>
        {pan && (
          <div className="flex gap-2">
            <dt className="text-muted-foreground w-14 shrink-0">PAN</dt>
            <dd className="figure">{pan}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function particulars(r: LedgerRow): { main: string; sub: string | null } {
  if (r.kind === "invoice") {
    return {
      main: `Invoice ${r.invoiceNumber ?? ""}`.trim(),
      sub: [r.title, r.dueOn ? `due ${formatDay(r.dueOn)}` : null].filter(Boolean).join(", ") || null,
    };
  }
  const mode = r.mode ? (PAYMENT_MODE_LABEL[r.mode as keyof typeof PAYMENT_MODE_LABEL] ?? r.mode) : null;
  return {
    main: r.invoiceNumber ? `Payment against ${r.invoiceNumber}` : "Payment (not linked to an invoice)",
    sub: [mode, r.reference ? `ref ${r.reference}` : null].filter(Boolean).join(", ") || null,
  };
}

export default async function StatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fy?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const brand = await prisma.brand.findFirst({ where: { id, workspaceId: ctx.workspaceId } });
  if (!brand) notFound();

  const [invoices, payments] = await Promise.all([
    prisma.invoice.findMany({
      where: { workspaceId: ctx.workspaceId, brandId: id, status: { in: ["ISSUED", "SENT"] } },
      select: { id: true, number: true, issueOn: true, dueOn: true, total: true, deal: { select: { title: true } } },
    }),
    // Money from this bill-to party: payments against its invoices, plus
    // payments recorded on its deals without an invoice (advances).
    prisma.payment.findMany({
      where: {
        workspaceId: ctx.workspaceId,
        OR: [
          { invoice: { brandId: id } },
          { invoiceId: null, deal: { OR: [{ billToId: id }, { billToId: null, brandId: id }] } },
        ],
      },
      select: {
        id: true,
        receivedOn: true,
        amount: true,
        tdsDeducted: true,
        mode: true,
        reference: true,
        invoice: { select: { number: true } },
      },
    }),
  ]);

  const today = todayISO();
  const all = sp.fy === "all";
  const fy = !all && sp.fy && isValidFY(sp.fy) ? sp.fy : currentFY();
  const range = all ? null : fyRange(fy);
  const fys = [
    ...new Set([...recentFYs(4), ...invoices.map((i) => fyOf(dateToISO(i.issueOn))), ...payments.map((p) => fyOf(dateToISO(p.receivedOn)))]),
  ].sort((a, b) => (a < b ? 1 : -1));

  const ledger = buildLedger(
    invoices.map((i) => ({
      id: i.id,
      number: i.number,
      issueOn: dateToISO(i.issueOn),
      dueOn: dateToISO(i.dueOn),
      total: i.total,
      title: i.deal?.title ?? null,
    })),
    payments.map((p) => ({
      id: p.id,
      receivedOn: dateToISO(p.receivedOn),
      amount: p.amount,
      tdsDeducted: p.tdsDeducted,
      mode: p.mode,
      reference: p.reference,
      invoiceNumber: p.invoice?.number ?? null,
    })),
    range,
  );

  const firstDate = ledger.rows[0]?.date;
  const periodStart = range?.start ?? firstDate ?? today;
  const periodEnd = range ? (range.end < today ? range.end : today) : today;
  const periodLabel = range ? `FY ${fy}: ${formatDay(range.start)} to ${formatDay(range.end)}` : `All time, up to ${formatDay(today)}`;

  const sellerAddress = [ws.addressLine1, ws.addressLine2, [ws.city, ws.pincode].filter(Boolean).join(" ")].filter(Boolean).join("\n");
  const brandAddress = [brand.address, [brand.city, brand.pincode].filter(Boolean).join(" ")].filter(Boolean).join("\n");
  const owes = ledger.closing;

  const summary = [
    { k: "Opening balance", v: ledger.opening, hide: !range },
    { k: "Invoiced", v: ledger.totals.invoiced },
    { k: "Received", v: ledger.totals.received },
    { k: "TDS deducted", v: ledger.totals.tds },
    { k: owes < 0 ? "Paid in advance" : "Balance due", v: Math.abs(owes), strong: true },
  ].filter((s) => !s.hide);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <style>{PRINT_CSS}</style>

      <div className="no-print flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 space-y-1.5">
          <Link
            href={`/brands/${brand.id}`}
            className="text-muted-foreground hover:text-foreground -ml-1 inline-flex items-center gap-1 text-[0.8125rem] font-semibold transition-colors"
          >
            <ChevronLeft className="size-4" />
            {brand.name}
          </Link>
          <p className="text-muted-foreground max-w-xl text-sm font-medium text-pretty">
            Send this to {brand.name}&apos;s accounts team to reconcile what has been invoiced, paid and deducted as TDS.
          </p>
        </div>
        <StatementControls fys={fys} current={all ? "all" : fy} />
      </div>

      <article className="statement-doc bg-card rounded-[22px] border-[1.5px] p-5 sm:p-8 print:rounded-none print:border-0 print:bg-transparent print:p-0">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b-[1.5px] pb-5">
          <div className="min-w-0">
            <h1 className="headline text-[1.75rem] sm:text-[2.125rem]">Statement of account</h1>
            <p className="text-muted-foreground mt-1 text-sm font-medium">{periodLabel}</p>
          </div>
          <p className="text-muted-foreground text-sm font-medium sm:text-right">
            As on {formatDay(periodEnd)}
            <br />
            {ledger.rows.length} {ledger.rows.length === 1 ? "entry" : "entries"}
          </p>
        </div>

        <div className="grid gap-6 border-b-[1.5px] py-5 sm:grid-cols-2 print:grid-cols-2">
          <Party
            label="From"
            name={ws.name}
            legalName={ws.legalName}
            gstin={ws.gstRegistered ? ws.gstin : null}
            pan={ws.pan}
            address={sellerAddress || null}
            state={stateName(ws.stateCode)}
          />
          <Party
            label="To"
            name={brand.name}
            legalName={brand.legalName}
            gstin={brand.gstin}
            pan={brand.pan}
            address={brandAddress || null}
            state={stateName(brand.stateCode)}
          />
        </div>

        <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-2xl border-[1.5px] bg-[var(--border)] my-5", summary.length === 5 ? "sm:grid-cols-5 print:grid-cols-5" : "sm:grid-cols-4 print:grid-cols-4")}>
          {summary.map((s, i) => (
            <div key={s.k} className={cn("bg-card px-4 py-3", i === summary.length - 1 && summary.length % 2 === 1 && "col-span-2 sm:col-span-1 print:col-span-1")}>
              <dt className="label-caps">{s.k}</dt>
              <dd className={cn("figure mt-1 text-[0.9375rem]", s.strong && "font-bold")}>{money(s.v)}</dd>
            </div>
          ))}
        </dl>

        {ledger.rows.length === 0 && !ledger.opening ? (
          <p className="text-muted-foreground rounded-2xl border-[1.5px] border-dashed px-5 py-10 text-center text-sm">
            No invoices or payments with {brand.name} in this period.
          </p>
        ) : (
          <>
            {/* Phones: one card per entry. Paper and wider screens get the table. */}
            <ol className="divide-y-[1.5px] border-y-[1.5px] sm:hidden print:hidden">
              {range && (
                <li className="flex items-baseline justify-between gap-3 py-3 text-sm">
                  <span className="font-semibold">Opening balance on {formatDay(periodStart)}</span>
                  <span className="figure font-semibold">{money(ledger.opening)}</span>
                </li>
              )}
              {ledger.rows.map((r) => {
                const p = particulars(r);
                return (
                  <li key={`${r.kind}-${r.id}`} className="py-3 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 font-semibold break-words">{p.main}</span>
                      <span className="figure shrink-0 font-semibold">
                        {r.kind === "invoice" ? money(r.invoiced) : `−${money(r.received)}`}
                      </span>
                    </div>
                    <div className="text-muted-foreground mt-0.5 flex items-baseline justify-between gap-3 text-xs">
                      <span className="min-w-0 break-words">
                        {formatDay(r.date)}
                        {p.sub ? `, ${p.sub}` : ""}
                      </span>
                      {r.tds > 0 && <span className="figure shrink-0">TDS −{money(r.tds)}</span>}
                    </div>
                    <div className="mt-1 text-right text-xs">
                      <span className="text-muted-foreground">Balance </span>
                      <span className="figure font-semibold">{money(r.balance)}</span>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="hidden overflow-x-auto sm:block print:block print:overflow-visible">
              <table className="w-full min-w-[44rem] border-collapse text-sm print:min-w-0 print:text-[11px]">
                <thead>
                  <tr className="border-b-[1.5px] text-left">
                    <th className="label-caps py-2.5 pr-3 font-bold">Date</th>
                    <th className="label-caps py-2.5 pr-3 font-bold">Particulars</th>
                    <th className="label-caps py-2.5 pr-3 text-right font-bold">Invoiced</th>
                    <th className="label-caps py-2.5 pr-3 text-right font-bold">Received</th>
                    <th className="label-caps py-2.5 pr-3 text-right font-bold">TDS</th>
                    <th className="label-caps py-2.5 text-right font-bold">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {range && (
                    <tr>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{formatDay(periodStart)}</td>
                      <td className="py-2.5 pr-3 font-semibold">Opening balance</td>
                      <td className="py-2.5 pr-3" />
                      <td className="py-2.5 pr-3" />
                      <td className="py-2.5 pr-3" />
                      <td className="figure py-2.5 text-right font-semibold">{money(ledger.opening)}</td>
                    </tr>
                  )}
                  {ledger.rows.map((r) => {
                    const p = particulars(r);
                    return (
                      <tr key={`${r.kind}-${r.id}`} className="align-top">
                        <td className="py-2.5 pr-3 whitespace-nowrap">{formatDay(r.date)}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{p.main}</div>
                          {p.sub && <div className="text-muted-foreground text-xs">{p.sub}</div>}
                        </td>
                        <td className="figure py-2.5 pr-3 text-right whitespace-nowrap">{r.invoiced ? money(r.invoiced) : ""}</td>
                        <td className="figure py-2.5 pr-3 text-right whitespace-nowrap">{r.received ? money(r.received) : ""}</td>
                        <td className="figure py-2.5 pr-3 text-right whitespace-nowrap">{r.tds ? money(r.tds) : ""}</td>
                        <td className="figure py-2.5 text-right whitespace-nowrap">{money(r.balance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-[1.5px] font-bold">
                    <td className="py-3 pr-3" />
                    <td className="py-3 pr-3">Total for the period</td>
                    <td className="figure py-3 pr-3 text-right whitespace-nowrap">{money(ledger.totals.invoiced)}</td>
                    <td className="figure py-3 pr-3 text-right whitespace-nowrap">{money(ledger.totals.received)}</td>
                    <td className="figure py-3 pr-3 text-right whitespace-nowrap">{money(ledger.totals.tds)}</td>
                    <td className="py-3" />
                  </tr>
                  <tr className="border-t-[1.5px] font-bold">
                    <td className="py-3 pr-3 whitespace-nowrap">{formatDay(periodEnd)}</td>
                    <td className="py-3 pr-3" colSpan={4}>
                      {owes < 0 ? "Closing balance (paid in advance)" : "Closing balance due"}
                    </td>
                    <td className="figure py-3 text-right whitespace-nowrap">{money(owes)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}

        <div className="text-muted-foreground mt-6 space-y-1 text-xs leading-relaxed">
          <p>
            Balance is what {brand.legalName || brand.name} owes {ws.legalName || ws.name}: invoice totals less payments received and TDS
            deducted. TDS counts as paid once it shows in Form 26AS / AIS{ws.pan ? ` against PAN ${ws.pan}` : ""}.
          </p>
          <p>Cancelled and draft invoices are not included. Generated on {formatDay(today)} with Dulypaid.</p>
        </div>
      </article>
    </div>
  );
}
