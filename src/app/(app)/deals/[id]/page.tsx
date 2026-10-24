import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ExternalLink, FilePlus2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { BreakdownCard } from "@/components/breakdown-card";
import { BrandMonogram, KV, Money, PayStatusPill, StagePill, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateToISO, formatDay, fyOf, relativeDay, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { stateName, SUPPLY_LABEL } from "@/lib/gst";
import { tdsPreset } from "@/lib/finance";
import { dealInclude, toDealRow } from "@/lib/server/deals";
import { invoicePayStatus } from "@/lib/status";
import { PLATFORM_LABEL, type DeliverableStatusId, type DeliverableTypeId, type PlatformId } from "@/lib/labels";
import { RecordPaymentButton, type PayableOption } from "../../payments/record-payment";
import { DeliverablesPanel } from "./deliverables-panel";
import { DealMenu } from "./deal-menu";
import { FilesPanel } from "./files-panel";
import { features } from "@/lib/env";
import { getLimits } from "@/lib/server/plan";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ctx = await pageCtx();
  const d = await prisma.deal.findFirst({ where: { id, workspaceId: ctx.workspaceId }, select: { title: true } });
  return { title: d?.title ?? "Deal" };
}

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await pageCtx();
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
      select: { id: true, number: true, status: true, issueOn: true, dueOn: true, total: true, settled: true, tdsExpected: true },
    }),
    prisma.payment.findMany({
      where: { dealId: deal.id, workspaceId: ctx.workspaceId },
      orderBy: { receivedOn: "desc" },
      include: { invoice: { select: { number: true } } },
    }),
  ]);

  const lead = ctx.workspace.reminderLeadDays;
  const row = toDealRow(deal, today, lead);
  const b = row.breakdown;
  const canWrite = can(ctx.role, "write");
  const tdsFromPayments = payments.reduce((s, p) => s + p.tdsDeducted, 0);
  const uninvoiced = Math.max(0, b.invoiceTotal - row.invoiced);

  const payable: PayableOption[] = [
    ...allInvoices
      .filter((i) => i.status === "ISSUED" || i.status === "SENT")
      .filter((i) => i.total - i.settled > 100)
      .map((i) => {
        const tdsSoFar = payments.filter((p) => p.invoiceId === i.id).reduce((s, p) => s + p.tdsDeducted, 0);
        return {
          invoiceId: i.id,
          dealId: deal.id,
          label: `${i.number ?? "Invoice"} · ${deal.brand.name}`,
          outstanding: i.total - i.settled,
          tdsRemaining: Math.max(0, Math.min(i.tdsExpected - tdsSoFar, i.total - i.settled)),
        };
      }),
    { invoiceId: null, dealId: deal.id, label: "Advance, before any invoice", outstanding: 0, tdsRemaining: 0 },
  ];

  const contact = deal.brand.contacts[0];

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        back={{ href: "/deals", label: "Deals" }}
        eyebrow={
          <>
            Brand deal · FY {fyOf(row.bookedOn)}
            {deal.isBarter && <span className="text-brand-ink">· Barter</span>}
          </>
        }
        title={deal.title}
        description={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/brands/${deal.brand.id}`} className="text-foreground inline-flex items-center gap-2 font-medium hover:underline">
              <BrandMonogram name={deal.brand.name} className="size-6 rounded-md text-[0.5625rem]" />
              {deal.brand.name}
            </Link>
            <StagePill stage={deal.stage} />
            {deal.stage !== "LOST" && <PayStatusPill status={row.payStatus} daysLate={row.daysLate} />}
            {deal.platforms.map((p) => (
              <StatusPill key={p} tone="muted">
                {PLATFORM_LABEL[p as PlatformId]}
              </StatusPill>
            ))}
          </div>
        }
        actions={
          canWrite && (
            <>
              <Button render={<Link href={`/deals/${deal.id}/edit`} />} variant="outline">
                <Pencil /> Edit
              </Button>
              <RecordPaymentButton options={payable} today={today} />
              <Button render={<Link href={`/invoices/new?deal=${deal.id}`} />}>
                <FilePlus2 /> {row.invoiced > 0 ? "Another invoice" : "Create invoice"}
              </Button>
              <DealMenu dealId={deal.id} stage={deal.stage} />
            </>
          )
        }
      />

      {deal.stage === "LOST" && (
        <div className="bg-muted text-muted-foreground rounded-xl px-4 py-3 text-sm">
          Marked lost{deal.lostReason ? `: ${deal.lostReason}` : "."} It stays out of your totals.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="min-w-0 space-y-6">
          {/* Money so far */}
          <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-[var(--border)] sm:grid-cols-4">
            {[
              { k: "Invoiced", v: row.invoiced, sub: uninvoiced > 0 && row.invoiced > 0 ? `${formatINR(uninvoiced)} not yet` : row.invoiced ? "incl. GST" : "nothing yet" },
              { k: "Received", v: row.received, sub: "in your bank", tone: "pos" as const },
              { k: "TDS deducted", v: tdsFromPayments, sub: "claimable" },
              {
                k: "Outstanding",
                v: row.outstanding,
                sub: row.dueOn ? `${row.dueIsExpected ? "expected" : "due"} ${formatDay(row.dueOn)}` : "-",
                tone: row.payStatus === "OVERDUE" ? ("neg" as const) : undefined,
              },
            ].map((t) => (
              <div key={t.k} className="bg-card p-4">
                <div className="label-caps">{t.k}</div>
                <Money paise={t.v} tone={t.v > 0 ? t.tone : undefined} className="mt-2 block text-lg font-medium" />
                <div className="text-muted-foreground mt-0.5 truncate text-xs">{t.sub}</div>
              </div>
            ))}
          </section>

          <div className="lg:hidden">
            <BreakdownCard
              b={b}
              agencyFeeBps={deal.agencyFeeBps}
              tdsBps={deal.tdsBps}
              gstBps={deal.gstBps}
              supplyType={deal.supplyType}
              eyebrow={`Brand deal · FY ${fyOf(row.bookedOn)}`}
            />
          </div>

          <DeliverablesPanel
            dealId={deal.id}
            canWrite={canWrite}
            today={today}
            defaultPlatform={(deal.platforms[0] as PlatformId) ?? "INSTAGRAM"}
            defaultGoLive={dateToISO(deal.goLiveOn)}
            items={deal.deliverables.map((v) => ({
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
            }))}
          />

          {/* Invoices */}
          <section className="bg-card rounded-2xl border">
            <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
              <div>
                <h2 className="text-[0.9375rem] font-semibold tracking-tight">Invoices</h2>
                <p className="text-muted-foreground text-xs">
                  {row.invoiced > 0 ? `${formatINR(row.invoiced)} invoiced of ${formatINR(b.invoiceTotal)}` : "The payment clock starts with your invoice."}
                </p>
              </div>
              {canWrite && (
                <Button render={<Link href={`/invoices/new?deal=${deal.id}`} />} variant="outline" size="sm">
                  <FilePlus2 /> New
                </Button>
              )}
            </div>
            {allInvoices.length === 0 ? (
              <p className="text-muted-foreground px-5 py-8 text-sm sm:px-6">No invoices yet.</p>
            ) : (
              <ul className="mt-3 divide-y border-t">
                {allInvoices.map((i) => {
                  const st =
                    i.status === "DRAFT" || i.status === "CANCELLED"
                      ? null
                      : invoicePayStatus({ total: i.total, settled: i.settled, dueOn: dateToISO(i.dueOn) }, today, lead);
                  return (
                    <li key={i.id}>
                      <Link href={`/invoices/${i.id}`} className="hover:bg-accent/50 flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors sm:px-6">
                        <span className="figure min-w-[8.5rem] text-sm font-medium">{i.number ?? "Draft"}</span>
                        <span className="text-muted-foreground flex-1 text-xs">
                          {formatDay(i.issueOn)}
                          {i.dueOn ? ` · due ${formatDay(i.dueOn)}` : ""}
                        </span>
                        <Money paise={i.total} className="text-sm" />
                        {st ? (
                          <PayStatusPill status={st} />
                        ) : (
                          <StatusPill tone="muted">{i.status === "DRAFT" ? "Draft" : "Cancelled"}</StatusPill>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Payments */}
          <section className="bg-card rounded-2xl border">
            <div className="px-5 pt-5 sm:px-6">
              <h2 className="text-[0.9375rem] font-semibold tracking-tight">Payments</h2>
              <p className="text-muted-foreground text-xs">What actually reached you, with the TDS held back.</p>
            </div>
            {payments.length === 0 ? (
              <p className="text-muted-foreground px-5 py-8 text-sm sm:px-6">Nothing received yet.</p>
            ) : (
              <ul className="mt-3 divide-y border-t">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-sm sm:px-6">
                    <span className="figure w-24 text-xs">{formatDay(p.receivedOn)}</span>
                    <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
                      {p.invoice?.number ?? "Advance"}
                      {p.reference ? ` · ${p.reference}` : ""}
                    </span>
                    <span className="text-right">
                      <Money paise={p.amount} tone="pos" />
                      {p.tdsDeducted > 0 && (
                        <span className="text-muted-foreground block text-xs">+ {formatINR(p.tdsDeducted)} TDS</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <FilesPanel
            dealId={deal.id}
            canWrite={canWrite}
            enabled={features.storage()}
            allowed={getLimits(ctx.workspace).attachments}
            files={deal.attachments.map((a) => ({ id: a.id, name: a.name, size: a.size, createdAt: a.createdAt.toISOString() }))}
          />

          {/* Activity */}
          <section className="bg-card rounded-2xl border p-5 sm:p-6">
            <h2 className="text-[0.9375rem] font-semibold tracking-tight">Activity</h2>
            <ol className="relative mt-4 space-y-4 border-l pl-5">
              {deal.activities.map((a) => (
                <li key={a.id} className="relative">
                  <span className="bg-card absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-[var(--border)]" />
                  <p className="text-sm">{a.message}</p>
                  <p className="text-muted-foreground figure mt-0.5 text-[0.6875rem]">
                    {formatDay(a.createdAt.toISOString().slice(0, 10))}
                    {a.actor ? ` · ${a.actor}` : ""}
                  </p>
                </li>
              ))}
              {deal.activities.length === 0 && <li className="text-muted-foreground text-sm">Nothing yet.</li>}
            </ol>
          </section>
        </div>

        <aside className="min-w-0 space-y-6">
          <div className="hidden lg:block">
          <BreakdownCard
              b={b}
              agencyFeeBps={deal.agencyFeeBps}
              tdsBps={deal.tdsBps}
              gstBps={deal.gstBps}
              supplyType={deal.supplyType}
              eyebrow={`Brand deal · FY ${fyOf(row.bookedOn)}`}
            />
          </div>

          <section className="bg-card rounded-2xl border p-5">
            <h2 className="text-[0.9375rem] font-semibold tracking-tight">Terms</h2>
            <dl className="mt-2 divide-y">
              <KV k="Booked" v={<span className="figure">{formatDay(deal.bookedOn)}</span>} />
              <KV
                k="Payment"
                v={`${deal.paymentTermsDays} days from ${deal.termsFrom === "GO_LIVE" ? "go-live" : "invoice"}`}
              />
              {row.dueOn && (
                <KV
                  k={row.dueIsExpected ? "Expected by" : "Due"}
                  v={
                    <span className={cn("figure", row.payStatus === "OVERDUE" && "text-late-ink")}>
                      {formatDay(row.dueOn)} · {relativeDay(row.dueOn, today)}
                    </span>
                  }
                />
              )}
              {deal.goLiveOn && <KV k="Go-live" v={<span className="figure">{formatDay(deal.goLiveOn)}</span>} />}
              <KV k="TDS" v={tdsPreset(deal.tdsPreset).label} />
              <KV k="GST" v={SUPPLY_LABEL[deal.supplyType]} />
              {deal.agencyName && <KV k="Agency" v={deal.agencyName} />}
              {deal.exclusivityUntil && <KV k="Exclusive until" v={<span className="figure">{formatDay(deal.exclusivityUntil)}</span>} />}
              {deal.usageRightsUntil && <KV k="Usage rights until" v={<span className="figure">{formatDay(deal.usageRightsUntil)}</span>} />}
              {deal.billTo && <KV k="Billed to" v={deal.billTo.name} />}
            </dl>
            {deal.briefUrl && (
              <a href={deal.briefUrl} target="_blank" rel="noopener noreferrer" className="text-foreground mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline">
                Open brief <ExternalLink className="size-3.5" />
              </a>
            )}
          </section>

          <section className="bg-card rounded-2xl border p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[0.9375rem] font-semibold tracking-tight">Brand</h2>
              <Link href={`/brands/${deal.brand.id}`} className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-medium">
                Open <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
            <dl className="mt-2 divide-y">
              <KV k="Name" v={deal.brand.name} />
              <KV k="State" v={stateName(deal.brand.stateCode) ?? <span className="text-due-ink">Add for GST</span>} />
              {deal.brand.gstin && <KV k="GSTIN" v={<span className="figure text-xs">{deal.brand.gstin}</span>} />}
              {contact && <KV k="Contact" v={contact.name} />}
              {contact?.email && (
                <KV k="Email" v={<a href={`mailto:${contact.email}`} className="break-all hover:underline">{contact.email}</a>} />
              )}
            </dl>
          </section>

          {deal.notes && (
            <section className="bg-card rounded-2xl border p-5">
              <h2 className="text-[0.9375rem] font-semibold tracking-tight">Notes</h2>
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed whitespace-pre-wrap">{deal.notes}</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
