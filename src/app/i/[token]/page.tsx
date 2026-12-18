import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { ArrowUpRight, Download, Landmark, ShieldCheck, Smartphone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { APP_NAME } from "@/lib/brand";
import { dateToISO, diffDays, formatDay, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { invoicePayStatus } from "@/lib/status";
import { docKind, type BuyerSnapshot, type InvoiceDoc, type SellerSnapshot } from "@/lib/invoice-doc";
import { sellerSnapshot, buyerSnapshot } from "@/lib/server/invoices";
import { payableNow, qrSvg, recordView, upiUri, viewerIsMember } from "@/lib/server/invoice-share";
import { getAuthEmail } from "@/lib/auth";
import { InvoiceSheet } from "@/components/invoice-sheet";
import { LogoMark } from "@/components/brand/logo";
import { BrandMonogram } from "@/components/bits";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CopyField, PaidForm } from "./pay-parts";

export const dynamic = "force-dynamic";

const load = cache(async (token: string) => {
  if (!/^[\w-]{16,40}$/.test(token)) return null;
  const inv = await prisma.invoice.findUnique({
    where: { shareToken: token },
    include: {
      items: { orderBy: { sortOrder: "asc" } },
      brand: true,
      deal: { select: { title: true } },
      payments: { select: { tdsDeducted: true } },
      workspace: true,
    },
  });
  if (!inv || inv.status === "DRAFT") return null;
  return inv;
});

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const inv = await load(token);
  const robots = { index: false, follow: false };
  if (!inv) return { title: "Invoice not found", robots };
  const seller = (inv.seller as SellerSnapshot | null) ?? sellerSnapshot(inv.workspace);
  return {
    title: `Invoice ${inv.number ?? ""} from ${seller.legalName || seller.name}`,
    description: `${formatINR(inv.total, { paise: true })}${inv.deal?.title ? ` for ${inv.deal.title}` : ""}. View, download or pay.`,
    robots,
  };
}

export default async function HostedInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await load(token);
  if (!inv) notFound();

  const seller = (inv.seller as SellerSnapshot | null) ?? sellerSnapshot(inv.workspace);
  const buyer = (inv.buyer as BuyerSnapshot | null) ?? buyerSnapshot(inv.brand);
  const sellerName = seller.legalName || seller.name;
  const today = todayISO();
  const dueOn = dateToISO(inv.dueOn);
  const cancelled = inv.status === "CANCELLED";
  const status = cancelled ? null : invoicePayStatus({ total: inv.total, settled: inv.settled, dueOn }, today, inv.workspace.reminderLeadDays);
  const paid = status === "PAID";
  const tdsSoFar = inv.payments.reduce((s, p) => s + p.tdsDeducted, 0);
  const payable = payableNow(inv, tdsSoFar);
  const tdsLeft = Math.max(0, Math.min(inv.tdsExpected - tdsSoFar, Math.max(0, inv.total - inv.settled)));
  const late = dueOn && status === "OVERDUE" ? diffDays(today, dueOn) : 0;
  const number = inv.number ?? "";
  const upi =
    seller.upiId && payable > 0 && !cancelled && !paid
      ? upiUri({ upiId: seller.upiId, payee: sellerName, amountPaise: payable, note: `Invoice ${number}` })
      : null;
  const qr = upi ? await qrSvg(upi) : null;

  const doc: InvoiceDoc = {
    number: inv.number,
    status: inv.status,
    kind: docKind(inv.supplyType),
    issueOn: dateToISO(inv.issueOn),
    dueOn,
    supplyType: inv.supplyType,
    placeOfSupply: inv.placeOfSupply,
    seller,
    buyer,
    items: inv.items.map((i) => ({ description: i.description, sac: i.sac, quantity: i.quantity, rate: i.rate, amount: i.amount })),
    taxable: inv.taxable,
    gstBps: inv.gstBps,
    cgst: inv.cgst,
    sgst: inv.sgst,
    igst: inv.igst,
    total: inv.total,
    tdsBps: inv.tdsBps,
    tdsExpected: inv.tdsExpected,
    notes: inv.notes,
    paid,
    campaign: inv.deal?.title ?? null,
  };

  // Count the view after the response, unless it's the creator (or their team) looking.
  const viewer = await getAuthEmail();
  after(async () => {
    try {
      if (await viewerIsMember(inv.workspaceId, viewer)) return;
      await recordView({ id: inv.id, workspaceId: inv.workspaceId, number: inv.number, brandName: inv.brand.name, firstViewedAt: inv.firstViewedAt });
    } catch (e) {
      console.error("[invoice view]", e);
    }
  });

  const headline = cancelled
    ? "This invoice was cancelled"
    : paid
      ? "Paid in full. Thank you!"
      : status === "OVERDUE"
        ? `Overdue by ${late} day${late === 1 ? "" : "s"}`
        : dueOn
          ? `Due ${formatDay(dueOn)}`
          : "Payment due";

  return (
    <div className="bg-background text-foreground min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 pt-6 sm:px-8">
        <BrandMonogram name={sellerName} className="size-10 rounded-[12px] text-sm" />
        <div className="min-w-0">
          <div className="truncate font-bold">{sellerName}</div>
          <div className="text-muted-foreground text-xs font-semibold">
            Invoice {number} · to {buyer.legalName || buyer.name}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-5 pt-6 pb-16 sm:px-8 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:pt-8">
        <section aria-labelledby="pay-title" className="space-y-4 lg:sticky lg:top-6">
          <div className={cn("bg-card rounded-[22px] p-6", paid || cancelled ? "border-[1.5px]" : "pop")}>
            <p
              id="pay-title"
              className={cn(
                "text-sm font-bold",
                status === "OVERDUE" ? "text-late-ink" : paid ? "text-paid-ink" : "text-muted-foreground",
              )}
            >
              {headline}
            </p>
            <div className="figure-display mt-1 text-[2.75rem] leading-none tracking-[-0.03em]">
              {formatINR(cancelled ? inv.total : paid ? inv.total : payable, { paise: true })}
            </div>
            {!cancelled && !paid && (
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                {tdsLeft > 0
                  ? `Invoice total ${formatINR(inv.total, { paise: true })}, less ${formatINR(tdsLeft, { paise: true })} TDS you deduct and deposit.`
                  : inv.settled > 0
                    ? `Left to pay of ${formatINR(inv.total, { paise: true })}.`
                    : `Invoice total, including GST.`}
              </p>
            )}
            {inv.brandPaidAt && !paid && !cancelled && (
              <p className="bg-paid/12 text-paid-ink mt-4 rounded-xl px-3 py-2 text-sm font-semibold">
                Marked as paid on {formatDay(dateToISO(inv.brandPaidAt))}
                {inv.brandPaidRef ? ` (ref ${inv.brandPaidRef})` : ""}. {seller.name.split(" ")[0]} will confirm once it lands.
              </p>
            )}
            <a
              href={`/i/${token}/pdf?download=1`}
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-5 w-full")}
            >
              <Download /> Download PDF
            </a>
          </div>

          {!cancelled && !paid && (
            <>
              {upi && qr && (
                <div className="bg-card rounded-[22px] border-[1.5px] p-6">
                  <h2 className="flex items-center gap-2 font-bold">
                    <Smartphone className="size-4" /> Pay by UPI
                  </h2>
                  <div className="mt-4 flex items-center gap-5">
                    <div
                      role="img"
                      aria-label={`UPI QR code to pay ${formatINR(payable, { paise: true })} to ${seller.upiId}`}
                      className="size-32 shrink-0 rounded-xl bg-white p-2.5 ring-1 ring-black/5 [&_svg]:size-full"
                      dangerouslySetInnerHTML={{ __html: qr }}
                    />
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      Scan with any UPI app. The amount and invoice number fill in for you.
                    </p>
                  </div>
                  <a href={upi} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "mt-4 w-full md:hidden")}>
                    Open UPI app
                  </a>
                  <CopyField label="UPI ID" value={seller.upiId!} className="mt-4" />
                  {payable > 10000000 && (
                    <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
                      Most UPI apps cap a single payment at ₹1 lakh. For more, use a bank transfer.
                    </p>
                  )}
                </div>
              )}

              {seller.bankAccountNumber && (
                <div className="bg-card rounded-[22px] border-[1.5px] p-6">
                  <h2 className="flex items-center gap-2 font-bold">
                    <Landmark className="size-4" /> Bank transfer (NEFT, RTGS, IMPS)
                  </h2>
                  <div className="mt-3 space-y-2">
                    <CopyField label="Account name" value={seller.bankAccountName || sellerName} />
                    <CopyField label="Account number" value={seller.bankAccountNumber} mono />
                    {seller.bankIfsc && <CopyField label="IFSC" value={seller.bankIfsc} mono />}
                    {seller.bankName && <CopyField label="Bank" value={seller.bankName} copy={false} />}
                  </div>
                </div>
              )}

              {!inv.brandPaidAt && <PaidForm token={token} />}
            </>
          )}

          <p className="text-muted-foreground flex items-start gap-2 px-1 text-xs leading-relaxed">
            <ShieldCheck className="mt-px size-3.5 shrink-0" />
            This page is private to whoever has the link. {APP_NAME} never handles the money: you pay {seller.name.split(" ")[0]} directly.
          </p>
        </section>

        <section aria-label="Invoice" className="min-w-0">
          <InvoiceSheet doc={doc} />
        </section>
      </main>

      <footer className="border-t-[1.5px]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm sm:px-8">
          <span className="text-muted-foreground flex items-center gap-2 font-semibold">
            <LogoMark size={20} /> Sent with {APP_NAME}
          </span>
          <Link href="/" className="text-foreground inline-flex items-center gap-1 font-bold underline-offset-4 hover:underline">
            Creators: get paid on time with {APP_NAME} <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
