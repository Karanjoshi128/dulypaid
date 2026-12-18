import type { Metadata } from "next";
import { describePayer, payerHistory } from "@/lib/server/payer-history";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ChevronLeft, Clock, ExternalLink, FilePlus2, FileText, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brandTint, initialsFor, Money, PayStatusPill, StagePill, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateToISO, formatDay, formatDayShort, fyOf, instantToISO, relativeDay, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { stateName, SUPPLY_LABEL } from "@/lib/gst";
import { tdsPreset } from "@/lib/finance";
import { msmeInterest } from "@/lib/msme";
import { nudgeDraft } from "@/lib/nudge";
import { dealInclude, toDealRow } from "@/lib/server/deals";
import { invoicePayStatus } from "@/lib/status";
import { PLATFORM_LABEL, type DeliverableStatusId, type DeliverableTypeId, type PlatformId } from "@/lib/labels";
import { RecordPaymentButton, type PayableOption } from "../../payments/record-payment";
import { DeliverablesPanel } from "./deliverables-panel";
import { DealMenu } from "./deal-menu";
import { FilesPanel } from "./files-panel";
import { FineRow, Panel, SliceCard, Tracker, WhatsAppGlyph, type Step } from "./deal-parts";
import { whatsappLink } from "@/lib/whatsapp";
import { features } from "@/lib/env";
import { getLimits } from "@/lib/server/plan";
import { cn } from "@/lib/utils";
import { ensureShareToken, shareUrl } from "@/lib/server/invoice-share";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ctx = await pageCtx();
  const d = await prisma.deal.findFirst({ where: { id, workspaceId: ctx.workspaceId }, select: { title: true } });
  return { title: d?.title ?? "Deal" };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const today = todayISO();
  const deal = await prisma.deal.findFirst({
    where: { id, workspaceId: ctx.workspaceId },
    include: {
      ...dealInclude,
      brand: {
        select: {
          id: true,
          name: true,
          kind: true,
          stateCode: true,
          gstin: true,
          contacts: { orderBy: [{ isBilling: "desc" }, { createdAt: "asc" }], take: 2 },
        },
      },
      billTo: { select: { id: true, name: true } },
      deliverables: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      activities: { orderBy: { createdAt: "desc" }, take: 25 },
      attachments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!deal) notFound();

  const [allInvoices, payments] = await Promise.all([
    prisma.invoice.findMany({
      where: { dealId: deal.id, workspaceId: ctx.workspaceId },
      orderBy: [{ issueOn: "asc" }, { createdAt: "asc" }],
      select: { id: true, number: true, status: true, issueOn: true, dueOn: true, total: true, settled: true, tdsExpected: true, sentAt: true },
    }),
    prisma.payment.findMany({
      where: { dealId: deal.id, workspaceId: ctx.workspaceId },
      orderBy: { receivedOn: "desc" },
      include: { invoice: { select: { number: true } } },
    }),
  ]);

  const lead = ws.reminderLeadDays;
  const row = toDealRow(deal, today, lead);
  const b = row.breakdown;
  const canWrite = can(ctx.role, "write");
  const tdsFromPayments = payments.reduce((s, p) => s + p.tdsDeducted, 0);
  const uninvoiced = Math.max(0, b.invoiceTotal - row.invoiced);
  const brand = deal.brand;
  const tint = brandTint(brand.name);
  const contact = brand.contacts[0];
  const overdue = row.payStatus === "OVERDUE";

  // Issued invoices with their payment status; the earliest overdue one drives the nudge.
  const issued = allInvoices
    .filter((i) => i.status === "ISSUED" || i.status === "SENT")
    .map((i) => ({ ...i, due: dateToISO(i.dueOn), st: invoicePayStatus({ total: i.total, settled: i.settled, dueOn: dateToISO(i.dueOn) }, today, lead) }));
  const lateInvoices = issued.filter((i) => i.st === "OVERDUE").sort((x, y) => (x.due ?? "").localeCompare(y.due ?? ""));
  const lateInvoice = lateInvoices[0];
  const lateOutstanding = lateInvoices.reduce((s, i) => s + i.total - i.settled, 0);
  const headInvoice =
    lateInvoice ??
    [...issued].reverse().find((i) => i.st !== "PAID") ??
    [...allInvoices].reverse().find((i) => i.status !== "CANCELLED");

  const payable: PayableOption[] = [
    ...issued
      .filter((i) => i.total - i.settled > 100)
      .map((i) => {
        const tdsSoFar = payments.filter((p) => p.invoiceId === i.id).reduce((s, p) => s + p.tdsDeducted, 0);
        return {
          invoiceId: i.id,
          dealId: deal.id,
          label: `${i.number ?? "Invoice"} · ${brand.name}`,
          outstanding: i.total - i.settled,
          tdsRemaining: Math.max(0, Math.min(i.tdsExpected - tdsSoFar, i.total - i.settled)),
        };
      }),
    { invoiceId: null, dealId: deal.id, label: "Advance, before any invoice", outstanding: 0, tdsRemaining: 0 },
  ];

  // How this payer has treated earlier invoices, from this workspace's own records.
  const payerId = deal.billToId ?? deal.brandId;
  const payerName = deal.billTo?.name ?? brand.name;
  const ph = (await payerHistory(ctx.workspaceId, [payerId])).get(payerId);
  const payer = ph ? describePayer(ph) : null;

  // The same reminder the invoice page sends, opened in WhatsApp.
  const lateLink = canWrite && lateInvoice?.number ? shareUrl(await ensureShareToken(lateInvoice.id)) : null;
  const nudge =
    canWrite && lateInvoice?.number
      ? nudgeDraft({
          contactName: contact?.name ?? null,
          senderName: ctx.user.name || ws.name,
          number: lateInvoice.number,
          campaign: deal.title,
          outstanding: lateInvoice.total - lateInvoice.settled,
          dueOn: lateInvoice.due,
          today,
          msme: { enabled: ws.msmeRegistered, udyam: ws.udyamNumber, bankRateBps: ws.msmeBankRateBps },
          link: lateLink,
        })
      : null;
  const nudgeTo = contact?.name.split(" ")[0] ?? brand.name;
  const interest =
    lateInvoice?.due && ws.msmeRegistered ? msmeInterest(lateOutstanding, lateInvoice.due, today, ws.msmeBankRateBps) : 0;

  // "Progress": Booked · Content live · Invoice sent · Due · Paid.
  const pipeline = deal.stage === "INBOUND" || deal.stage === "NEGOTIATING";
  const dels = deal.deliverables;
  const contentLive =
    (dels.length > 0 && dels.every((v) => v.status === "LIVE")) || deal.stage === "DELIVERED" || deal.stage === "CLOSED";
  const wentLive = dels
    .map((v) => dateToISO(v.wentLiveOn))
    .filter((x): x is string => Boolean(x))
    .sort()
    .at(-1);
  const firstIssued = issued[0];
  const paid = row.payStatus === "PAID";
  const lastDue = issued
    .map((i) => i.due)
    .filter((x): x is string => Boolean(x))
    .sort()
    .at(-1);
  const steps: Step[] = [
    { label: "Booked", state: pipeline ? "todo" : "done", sub: pipeline ? "talking" : formatDayShort(row.bookedOn) },
    {
      label: "Content live",
      state: contentLive ? "done" : "todo",
      sub: contentLive
        ? formatDayShort(wentLive ?? row.goLiveOn, "-")
        : row.goLiveOn
          ? `by ${formatDayShort(row.goLiveOn)}`
          : "-",
    },
    {
      label: "Invoice sent",
      state: firstIssued ? "done" : "todo",
      sub: firstIssued ? formatDayShort(dateToISO(firstIssued.sentAt) ?? dateToISO(firstIssued.issueOn)) : "-",
    },
    {
      label: "Due",
      state: overdue ? "late" : paid ? "done" : "todo",
      sub: row.dueOn
        ? `${formatDayShort(row.dueOn)}${row.dueIsExpected ? ", est." : ""}`
        : paid && lastDue
          ? formatDayShort(lastDue)
          : "-",
    },
    {
      label: "Paid",
      state: paid ? "done" : "todo",
      sub: paid && payments[0] ? formatDayShort(payments[0].receivedOn) : row.payStatus === "PARTIAL" ? "part-paid" : "-",
    },
  ];

  const deliverableItems = dels.map((v) => ({
    id: v.id,
    type: v.type as DeliverableTypeId,
    platform: v.platform as PlatformId,
    quantity: v.quantity,
    title: v.title,
    status: v.status as DeliverableStatusId,
    draftDueOn: dateToISO(v.draftDueOn),
    submittedOn: dateToISO(v.submittedOn),
    approvedOn: dateToISO(v.approvedOn),
    goLiveOn: dateToISO(v.goLiveOn),
    wentLiveOn: dateToISO(v.wentLiveOn),
    liveUrl: v.liveUrl,
    notes: v.notes,
  }));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Brand-tinted header band */}
      <header className={cn(tint, "rounded-[28px] bg-(--tint-bg) px-5 pt-5 pb-6 sm:px-8 sm:pt-6 sm:pb-8")}>
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-(--tint-fg)">
            <li>
              <Link href="/deals" className="-ml-1 inline-flex items-center gap-1 rounded-md hover:underline">
                <ChevronLeft className="size-4" aria-hidden />
                Deals
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li className="min-w-0">
              <Link href={`/brands/${brand.id}`} className="block truncate rounded-md hover:underline">
                {brand.name}
              </Link>
            </li>
          </ol>
        </nav>

        <div className="mt-5 flex flex-col gap-6 sm:mt-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 sm:gap-x-6 sm:gap-y-2.5">
            <span
              aria-hidden
              className="font-display grid size-16 shrink-0 -rotate-6 place-items-center rounded-[20px] bg-(--tint-fg) text-2xl font-bold tracking-tight text-(--tint-bg) sm:row-span-2 sm:size-[5.75rem] sm:rounded-[26px] sm:text-[2.125rem]"
            >
              {initialsFor(brand.name)}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 sm:self-end">
              <StagePill stage={deal.stage} className="bg-card dark:bg-card" />
              {overdue ? (
                <span className="bg-late-ink dark:bg-late inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-bold whitespace-nowrap text-white dark:text-[#1a0f0a]">
                  <Clock className="size-3" strokeWidth={2.6} aria-hidden />
                  {plural(row.daysLate, "day")} late
                </span>
              ) : (
                deal.stage !== "LOST" && <PayStatusPill status={row.payStatus} className="bg-card dark:bg-card" />
              )}
              {deal.isBarter && (
                <StatusPill tone="brand" className="bg-card dark:bg-card">
                  Barter
                </StatusPill>
              )}
            </div>
            <h1 className="headline col-span-2 text-[2.125rem] break-words sm:col-span-1 sm:col-start-2 sm:self-start sm:text-[3.25rem]">
              {deal.title}
            </h1>
            {ph && payer && (
              <p className="text-muted-foreground col-span-2 text-sm font-medium sm:col-span-1 sm:col-start-2">
                <span className="text-foreground font-semibold">
                  {payerName}: {payer.headline.charAt(0).toLowerCase() + payer.headline.slice(1)}
                </span>
                {payer.onTime && ` · ${payer.onTime}`} · {payer.basis.charAt(0).toLowerCase() + payer.basis.slice(1)}
                {ph.overdueNow > 0 && ` · ${plural(ph.overdueNow, "invoice")} overdue now`}
              </p>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 lg:w-auto lg:shrink-0 lg:flex-nowrap">
            {headInvoice ? (
              <Button render={<Link href={`/invoices/${headInvoice.id}`} />} variant="outline" size="lg" className="max-sm:flex-1">
                <FileText /> Invoice
                {headInvoice.number && <span className="sr-only"> {headInvoice.number}</span>}
              </Button>
            ) : (
              canWrite && (
                <Button render={<Link href={`/invoices/new?deal=${deal.id}`} />} variant="outline" size="lg" className="max-sm:flex-1">
                  <FilePlus2 /> Create invoice
                </Button>
              )
            )}
            {nudge && (
              <Button
                render={<a href={whatsappLink(nudge.body, contact?.phone)} target="_blank" rel="noopener noreferrer" />}
                variant="whatsapp"
                size="lg"
                className="pop-press border-2 border-foreground shadow-pop max-sm:order-first max-sm:w-full dark:border-foreground/90"
              >
                <WhatsAppGlyph className="size-[1.125rem]" />
                Nudge {nudgeTo} on WhatsApp
                <span className="sr-only"> (opens WhatsApp)</span>
              </Button>
            )}
            {canWrite && <DealMenu dealId={deal.id} stage={deal.stage} className="size-[46px]" />}
          </div>
        </div>
      </header>

      {deal.stage === "LOST" && (
        <div className="bg-muted text-muted-foreground rounded-[22px] px-5 py-3.5 text-sm font-medium">
          Marked lost{deal.lostReason ? `: ${deal.lostReason}` : "."} It stays out of your totals.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-6">
          <SliceCard b={b} agencyFeeBps={deal.agencyFeeBps} agencyName={deal.agencyName} gstBps={deal.gstBps} supplyType={deal.supplyType} />

          <Panel id="stands" title="Progress">
            <Tracker steps={steps} />

            {overdue && (
              <p className="bg-late/10 dark:bg-late/14 mt-5 rounded-2xl px-4 py-3.5 text-sm leading-relaxed font-semibold">
                {brand.name} is {plural(row.daysLate, "day")} past the {deal.paymentTermsDays}-day window.{" "}
                {ws.msmeRegistered ? (
                  <>
                    As an MSME, you can add interest:{" "}
                    <span className="text-late-ink whitespace-nowrap">{formatINR(Math.round(interest / 100) * 100)} so far.</span>
                  </>
                ) : (
                  <>
                    Udyam-registered?{" "}
                    <Link href="/settings/business" className="text-late-ink underline underline-offset-2">
                      Turn on MSME interest
                    </Link>{" "}
                    and reminders add it for you.
                  </>
                )}
              </p>
            )}

            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t-[1.5px] border-dashed pt-5 sm:grid-cols-4">
              {[
                {
                  k: "Invoiced",
                  v: row.invoiced,
                  sub: uninvoiced > 0 && row.invoiced > 0 ? `${formatINR(uninvoiced)} not yet` : row.invoiced ? "incl. GST" : "nothing yet",
                },
                { k: "Received", v: row.received, sub: "in your bank", tone: "pos" as const },
                { k: "TDS deducted", v: tdsFromPayments, sub: "claimable" },
                {
                  k: "Outstanding",
                  v: row.outstanding,
                  sub: row.dueOn ? `${row.dueIsExpected ? "expected" : "due"} ${formatDayShort(row.dueOn)}` : "-",
                  tone: overdue ? ("neg" as const) : undefined,
                },
              ].map((t) => (
                <div key={t.k} className="min-w-0">
                  <dt className="label-caps">{t.k}</dt>
                  <dd className="mt-1">
                    <Money paise={t.v} tone={t.v > 0 ? t.tone : undefined} className="block text-base font-bold" />
                    <span className="text-muted-foreground block text-xs font-medium">{t.sub}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel
            id="invoices"
            title="Invoices"
            description={
              row.invoiced > 0 ? `${formatINR(row.invoiced)} invoiced of ${formatINR(b.invoiceTotal)}` : "The payment clock starts with your invoice."
            }
            action={
              canWrite && (
                <Button render={<Link href={`/invoices/new?deal=${deal.id}`} />} variant="outline" size="sm">
                  <FilePlus2 /> {row.invoiced > 0 ? "Another invoice" : "New"}
                </Button>
              )
            }
          >
            {allInvoices.length === 0 ? (
              <p className="text-muted-foreground mt-4 text-sm">No invoices yet.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {allInvoices.map((i) => {
                  const st =
                    i.status === "DRAFT" || i.status === "CANCELLED"
                      ? null
                      : invoicePayStatus({ total: i.total, settled: i.settled, dueOn: dateToISO(i.dueOn) }, today, lead);
                  return (
                    <li key={i.id}>
                      <Link
                        href={`/invoices/${i.id}`}
                        className="bg-muted/70 hover:bg-accent flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl px-4 py-3 transition-colors"
                      >
                        <span className="min-w-0 flex-1 basis-40">
                          <span className="block font-mono text-[0.8125rem] font-semibold">{i.number ?? "Draft"}</span>
                          <span className="text-muted-foreground block text-xs font-medium">
                            {formatDay(i.issueOn)}
                            {i.dueOn ? ` · due ${formatDay(i.dueOn)}` : ""}
                          </span>
                        </span>
                        <span className="ml-auto flex items-center gap-3">
                          <Money paise={i.total} className="text-sm" />
                          {st ? (
                            <PayStatusPill status={st} />
                          ) : (
                            <StatusPill tone="muted">{i.status === "DRAFT" ? "Draft" : "Cancelled"}</StatusPill>
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            id="payments"
            title="Payments"
            description="What actually reached you, with the TDS held back."
            action={canWrite && <RecordPaymentButton options={payable} today={today} size="sm" />}
          >
            {payments.length === 0 ? (
              <p className="text-muted-foreground mt-4 text-sm">Nothing received yet.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {payments.map((p) => (
                  <li key={p.id} className="bg-muted/70 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl px-4 py-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="figure block text-[0.8125rem]">{formatDay(p.receivedOn)}</span>
                      <span className="text-muted-foreground block truncate text-xs font-medium">
                        {p.invoice?.number ?? "Advance"}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </span>
                    </span>
                    <span className="text-right">
                      <Money paise={p.amount} tone="pos" />
                      {p.tdsDeducted > 0 && <span className="text-muted-foreground block text-xs font-medium">+ {formatINR(p.tdsDeducted)} TDS</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel id="activity" title="Activity">
            <ol className="relative mt-4 space-y-4 border-l-[1.5px] pl-5">
              {deal.activities.map((a) => (
                <li key={a.id} className="relative">
                  <span aria-hidden className="bg-card absolute top-1.5 -left-[1.62rem] size-2.5 rounded-full border-2 border-[var(--border)]" />
                  <p className="text-sm font-medium">{a.message}</p>
                  <p className="text-muted-foreground figure mt-0.5 text-[0.6875rem]">
                    {formatDay(instantToISO(a.createdAt))}
                    {a.actor ? ` · ${a.actor}` : ""}
                  </p>
                </li>
              ))}
              {deal.activities.length === 0 && <li className="text-muted-foreground text-sm">Nothing yet.</li>}
            </ol>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <DeliverablesPanel
            dealId={deal.id}
            canWrite={canWrite}
            today={today}
            tint={tint}
            defaultPlatform={(deal.platforms[0] as PlatformId) ?? "INSTAGRAM"}
            defaultGoLive={dateToISO(deal.goLiveOn)}
            items={deliverableItems}
          />

          <Panel
            id="fine-print"
            title="Deal details"
            action={
              canWrite && (
                <Button render={<Link href={`/deals/${deal.id}/edit`} />} variant="outline" size="sm">
                  <Pencil /> Edit
                </Button>
              )
            }
          >
            <dl className="mt-4 border-b-[1.5px] border-dashed">
              <FineRow
                k="Paid within"
                v={`${deal.paymentTermsDays} days of ${deal.termsFrom === "GO_LIVE" ? "going live" : "the invoice"}`}
              />
              {row.dueOn && (
                <FineRow
                  k={row.dueIsExpected ? "Expected by" : "Due"}
                  v={
                    <span className={cn(overdue && "text-late-ink")}>
                      {formatDay(row.dueOn)} · {relativeDay(row.dueOn, today)}
                    </span>
                  }
                />
              )}
              <FineRow
                k="Invoice"
                v={
                  headInvoice ? (
                    <Link href={`/invoices/${headInvoice.id}`} className="hover:underline">
                      <span className="font-mono text-[0.8125rem]">{headInvoice.number ?? "Draft"}</span> · {formatINR(headInvoice.total)}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground font-semibold">Not yet</span>
                  )
                }
              />
              <FineRow
                k="Brand"
                v={
                  <Link href={`/brands/${brand.id}`} className="inline-flex items-center gap-1 hover:underline">
                    {brand.name} <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                }
              />
              {contact && <FineRow k="Brand contact" v={contact.name} />}
              {contact?.email && (
                <FineRow
                  k="Email"
                  v={
                    <a href={`mailto:${contact.email}`} className="break-all hover:underline">
                      {contact.email}
                    </a>
                  }
                />
              )}
              {contact?.phone && (
                <FineRow
                  k="Phone"
                  v={
                    <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="figure hover:underline">
                      {contact.phone}
                    </a>
                  }
                />
              )}
              <FineRow k="Usage rights" v={deal.usageRightsUntil ? `Until ${formatDay(deal.usageRightsUntil)}` : "None"} />
              <FineRow k="Exclusivity" v={deal.exclusivityUntil ? `Until ${formatDay(deal.exclusivityUntil)}` : "None"} />
              <FineRow k="Booked" v={formatDay(deal.bookedOn)} />
              {deal.goLiveOn && <FineRow k="Go-live" v={formatDay(deal.goLiveOn)} />}
              {deal.platforms.length > 0 && (
                <FineRow k="Platforms" v={deal.platforms.map((p) => PLATFORM_LABEL[p as PlatformId] ?? p).join(", ")} />
              )}
              <FineRow k="TDS" v={tdsPreset(deal.tdsPreset).label} />
              <FineRow k="GST" v={SUPPLY_LABEL[deal.supplyType]} />
              <FineRow k="Brand state" v={stateName(brand.stateCode) ?? <span className="text-due-ink">Add for GST</span>} />
              {brand.gstin && <FineRow k="GSTIN" v={<span className="font-mono text-xs">{brand.gstin}</span>} />}
              {deal.agencyName && <FineRow k="Agency" v={deal.agencyName} />}
              {deal.billTo && <FineRow k="Billed to" v={deal.billTo.name} />}
              <FineRow k="Financial year" v={`FY ${fyOf(row.bookedOn)}`} />
            </dl>
            {deal.briefUrl && (
              <a
                href={deal.briefUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground mt-4 inline-flex items-center gap-1 text-sm font-bold underline-offset-2 hover:underline"
              >
                Open brief <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
          </Panel>

          <FilesPanel
            dealId={deal.id}
            canWrite={canWrite}
            enabled={features.storage()}
            allowed={getLimits(ws).attachments}
            files={deal.attachments.map((a) => ({ id: a.id, name: a.name, size: a.size, createdAt: a.createdAt.toISOString() }))}
          />

          {deal.notes && (
            <Panel id="notes" title="Notes">
              <p className="text-muted-foreground mt-3 text-sm leading-relaxed font-medium whitespace-pre-wrap">{deal.notes}</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
