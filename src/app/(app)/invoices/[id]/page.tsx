import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { InvoiceSheet } from "@/components/invoice-sheet";
import { KV, Money, PayStatusPill, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { features } from "@/lib/env";
import { dateToISO, formatDay, instantToISO, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { invoicePayStatus } from "@/lib/status";
import { nudgeDraft } from "@/lib/nudge";
import { loadInvoiceDoc } from "@/lib/server/invoices";
import { getLimits } from "@/lib/server/plan";
import { InvoiceActions } from "./invoice-actions";
import { BrandLinkCard } from "./brand-link-card";
import { ensureShareToken, shareMessage, shareUrl } from "@/lib/server/invoice-share";
import { whatsappLink } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ctx = await pageCtx();
  const inv = await prisma.invoice.findFirst({ where: { id, workspaceId: ctx.workspaceId }, select: { number: true } });
  return { title: inv?.number ?? "Draft invoice" };
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await pageCtx();
  const loaded = await loadInvoiceDoc(ctx.workspaceId, id);
  if (!loaded) notFound();
  const { inv, doc } = loaded;
  const today = todayISO();
  const ws = ctx.workspace;
  const outstanding = Math.max(0, inv.total - inv.settled);
  const live = inv.status === "ISSUED" || inv.status === "SENT";
  const status = live ? invoicePayStatus({ total: inv.total, settled: inv.settled, dueOn: dateToISO(inv.dueOn) }, today, ws.reminderLeadDays) : null;
  // Issued, but the brand doesn't have it yet: not sent, shared, opened or paid.
  const ready = inv.status === "ISSUED" && inv.viewCount === 0 && inv.settled === 0 && !inv.brandPaidAt;
  const contacts = await prisma.brandContact.findMany({
    where: { brandId: inv.brandId },
    orderBy: [{ isBilling: "desc" }, { createdAt: "asc" }],
    take: 1,
  });
  const contact = contacts[0];
  const tdsSoFar = inv.payments.reduce((s, p) => s + p.tdsDeducted, 0);
  const sender = ctx.user.name || ws.name;
  const link = inv.status !== "DRAFT" && doc.number ? shareUrl(inv.shareToken ?? (await ensureShareToken(inv.id))) : null;
  const greeting = `Hi${contact?.name ? ` ${contact.name.split(" ")[0]}` : ""},`;
  const about = `invoice ${doc.number ?? ""}${doc.campaign ? ` for ${doc.campaign}` : ""}, for ${formatINR(doc.total, { paise: true })}${doc.dueOn ? `, due on ${formatDay(doc.dueOn)}` : ""}.${doc.tdsExpected > 0 ? ` After TDS, the amount payable is ${formatINR(doc.total - doc.tdsExpected, { paise: true })}.` : ""}`;
  // The mail-app and WhatsApp message: nothing is attached there, so it carries the link instead.
  const linkMessage = link
    ? `${greeting}\n\nHere's ${about}\n\nYou can view it, download the PDF and pay by UPI or bank transfer here:\n${link}\n\nDo let me know once it's processed.\n\nThanks,\n${sender}`
    : null;
  const shareText =
    link && doc.number
      ? shareMessage({ number: doc.number, campaign: doc.campaign, total: doc.total, url: link, dueOn: doc.dueOn, dueLabel: doc.dueOn ? formatDay(doc.dueOn) : null })
      : null;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        back={inv.deal ? { href: `/deals/${inv.deal.id}`, label: inv.deal.title } : { href: "/invoices", label: "Invoices" }}
        eyebrow={
          <>
            {doc.kind === "BILL" ? "Invoice" : "Tax invoice"} · FY {inv.fy}
          </>
        }
        title={doc.number ?? <em>Draft invoice</em>}
        description={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground font-medium">{inv.brand.name}</span>
            {ready && <StatusPill tone="brand">Ready to send</StatusPill>}
            {status ? (
              !(ready && status === "AWAITING") && <PayStatusPill status={status} />
            ) : (
              <StatusPill tone="muted">{inv.status === "DRAFT" ? "Draft" : "Cancelled"}</StatusPill>
            )}
            {inv.status === "SENT" && inv.sentAt && <StatusPill tone="sent">Sent {formatDay(instantToISO(inv.sentAt))}</StatusPill>}
          </div>
        }
        actions={
          <InvoiceActions
            id={inv.id}
            status={inv.status}
            number={inv.number}
            paid={Boolean(inv.paidAt)}
            ready={ready}
            canWrite={can(ctx.role, "write")}
            email={{ configured: features.email(), allowed: getLimits(ws).emailToBrands }}
            billingEmail={contact?.email ?? null}
            phone={contact?.phone ?? null}
            today={today}
            defaultEmail={{
              subject: `Invoice ${doc.number ?? ""} from ${doc.seller.legalName || doc.seller.name}`,
              message: `${greeting}\n\nPlease find attached ${about}\n\nBank details are on the invoice. Do let me know once it's processed.\n\nThanks,\n${sender}`,
            }}
            share={link && linkMessage ? { link, message: linkMessage } : null}
            nudge={
              live && doc.number && outstanding > 100
                ? nudgeDraft({
                    contactName: contact?.name ?? null,
                    senderName: sender,
                    number: doc.number,
                    campaign: doc.campaign,
                    outstanding,
                    dueOn: doc.dueOn,
                    today,
                    msme: { enabled: ws.msmeRegistered, udyam: ws.udyamNumber, bankRateBps: ws.msmeBankRateBps },
                    link,
                  })
                : null
            }
            payable={
              live && inv.dealId
                ? [
                    {
                      invoiceId: inv.id,
                      dealId: inv.dealId,
                      label: `${inv.number} · ${inv.brand.name}`,
                      outstanding,
                      tdsRemaining: Math.max(0, Math.min(inv.tdsExpected - tdsSoFar, outstanding)),
                    },
                  ]
                : []
            }
          />
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <InvoiceSheet doc={doc} />

        <aside className="min-w-0 space-y-6">
          {inv.brandPaidAt && !inv.paidAt && live && (
            <section className="bg-paid/12 text-paid-ink rounded-2xl p-5" aria-label="Brand says paid">
              <h2 className="font-bold">{inv.brand.name} says it&apos;s paid</h2>
              <p className="mt-1 text-sm leading-relaxed">
                Marked paid on {formatDay(instantToISO(inv.brandPaidAt))}
                {inv.brandPaidRef ? `, reference ${inv.brandPaidRef}` : ""}. Check your bank, then record the payment.
              </p>
            </section>
          )}
          {link && shareText && (
            <BrandLinkCard
              link={link}
              whatsapp={whatsappLink(shareText, contact?.phone)}
              live={live}
              markSentId={inv.status === "ISSUED" && can(ctx.role, "write") ? inv.id : null}
              views={inv.viewCount}
              firstViewed={inv.firstViewedAt ? formatDay(instantToISO(inv.firstViewedAt)) : null}
              lastViewed={inv.lastViewedAt ? formatDay(instantToISO(inv.lastViewedAt)) : null}
            />
          )}
          <section className="bg-card rounded-2xl border p-5">
            <h2 className="text-[0.9375rem] font-semibold tracking-tight">Settlement</h2>
            <dl className="mt-2 divide-y">
              <KV k="Invoice total" v={<Money paise={inv.total} />} />
              <KV k="TDS expected" v={<Money paise={inv.tdsExpected} tone="muted" />} />
              <KV k="Received" v={<Money paise={inv.settled - tdsSoFar} tone="pos" />} />
              <KV k="TDS deducted" v={<Money paise={tdsSoFar} />} />
              <KV k="Outstanding" v={<Money paise={outstanding} className={status === "OVERDUE" ? "text-late-ink font-semibold" : "font-semibold"} />} />
              {inv.dueOn && <KV k="Due" v={<span className="figure">{formatDay(inv.dueOn)}</span>} />}
            </dl>
          </section>

          <section className="bg-card rounded-2xl border">
            <div className="px-5 pt-5">
              <h2 className="text-[0.9375rem] font-semibold tracking-tight">Payments</h2>
            </div>
            {inv.payments.length === 0 ? (
              <p className="text-muted-foreground px-5 py-6 text-sm">Nothing received yet.</p>
            ) : (
              <ul className="mt-3 divide-y border-t">
                {inv.payments.map((p) => (
                  <li key={p.id} className="flex items-baseline justify-between gap-3 px-5 py-3 text-sm">
                    <span className="figure text-xs">{formatDay(p.receivedOn)}</span>
                    <span className="text-right">
                      <Money paise={p.amount} tone="pos" />
                      {p.tdsDeducted > 0 && <span className="text-muted-foreground block text-xs">+ {formatINR(p.tdsDeducted)} TDS</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {inv.sentTo && (
            <p className="text-muted-foreground text-xs">
              Last emailed to {inv.sentTo}
              {inv.sentAt ? ` on ${formatDay(instantToISO(inv.sentAt))}` : ""}.
            </p>
          )}
          {inv.deal && (
            <Link href={`/deals/${inv.deal.id}`} className="text-muted-foreground hover:text-foreground block text-xs underline-offset-2 hover:underline">
              Open the deal: {inv.deal.title}
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
