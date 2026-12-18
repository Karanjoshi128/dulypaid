import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDays, todayISO } from "@/lib/dates";
import { sellerProblems } from "@/lib/server/invoices";
import { prefillFromDeal } from "@/lib/server/invoice-prefill";
import { InvoiceForm, type InvoiceFormValues } from "../invoice-form";
import { sellerDetails } from "../seller-details";

export const metadata: Metadata = { title: "New invoice" };
export const dynamic = "force-dynamic";

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ deal?: string; brand?: string }> }) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  if (!can(ctx.role, "write")) redirect("/invoices");
  const ws = ctx.workspace;
  const brands = await prisma.brand.findMany({
    where: { workspaceId: ws.id, archivedAt: null },
    select: { id: true, name: true, kind: true, stateCode: true, gstin: true },
    orderBy: { name: "asc" },
  });

  const today = todayISO();
  const fromDeal = sp.deal ? await prefillFromDeal(ws, sp.deal) : null;
  const initial: InvoiceFormValues =
    fromDeal ?? {
      dealId: null,
      dealTitle: null,
      brandId: sp.brand && brands.some((b) => b.id === sp.brand) ? sp.brand : "",
      issueOn: today,
      dueOn: addDays(today, ws.defaultTermsDays),
      supplyType: "AUTO",
      gstBps: ws.defaultGstBps,
      tdsBps: ws.defaultTdsBps,
      items: [{ key: 1, description: "", sac: ws.sacCode, quantity: 1, rate: null }],
      notes: ws.invoiceNotes ?? "Thank you for the collaboration. Kindly share the TDS certificate (Form 16A) once deposited.",
    };

  const problems = sellerProblems(ws);
  const back = new URLSearchParams();
  if (sp.deal) back.set("deal", sp.deal);
  if (sp.brand) back.set("brand", sp.brand);
  const returnTo = `/invoices/new${back.size ? `?${back}` : ""}`;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        back={fromDeal ? { href: `/deals/${fromDeal.dealId}`, label: fromDeal.dealTitle ?? "Deal" } : { href: "/invoices", label: "Invoices" }}
        eyebrow="New invoice"
        title={
          <>
            Raise an <em>invoice.</em>
          </>
        }
        description="GST-compliant, numbered in sequence for the financial year, with your bank details and the TDS the brand should deduct."
      />
      <InvoiceForm
        initial={initial}
        brands={brands}
        problems={problems}
        seller={{ details: sellerDetails(ws), canEdit: can(ctx.role, "settings"), returnTo }}
        workspace={{ gstRegistered: ws.gstRegistered, stateCode: ws.stateCode, sacCode: ws.sacCode }}
      />
    </div>
  );
}
