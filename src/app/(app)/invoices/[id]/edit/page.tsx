import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateToISO } from "@/lib/dates";
import { sellerProblems } from "@/lib/server/invoices";
import { InvoiceForm } from "../../invoice-form";
import { sellerDetails } from "../../seller-details";

export const metadata: Metadata = { title: "Edit draft" };
export const dynamic = "force-dynamic";

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const inv = await prisma.invoice.findFirst({
    where: { id, workspaceId: ws.id },
    include: { items: { orderBy: { sortOrder: "asc" } }, deal: { select: { title: true } }, brand: true },
  });
  if (!inv) notFound();
  if (inv.status !== "DRAFT" || !can(ctx.role, "write")) redirect(`/invoices/${id}`);
  const brands = await prisma.brand.findMany({
    where: { workspaceId: ws.id, OR: [{ archivedAt: null }, { id: inv.brandId }] },
    select: { id: true, name: true, kind: true, stateCode: true, gstin: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader back={{ href: `/invoices/${id}`, label: "Draft invoice" }} eyebrow="Draft" title={<>Edit <em>draft.</em></>} />
      <InvoiceForm
        brands={brands}
        problems={sellerProblems(ws)}
        seller={{ details: sellerDetails(ws), canEdit: can(ctx.role, "settings"), returnTo: `/invoices/${id}/edit` }}
        workspace={{ gstRegistered: ws.gstRegistered, stateCode: ws.stateCode, sacCode: ws.sacCode }}
        initial={{
          id: inv.id,
          dealId: inv.dealId,
          dealTitle: inv.deal?.title ?? null,
          brandId: inv.brandId,
          issueOn: dateToISO(inv.issueOn),
          dueOn: dateToISO(inv.dueOn),
          supplyType: inv.supplyType,
          gstBps: inv.gstBps || ws.defaultGstBps,
          tdsBps: inv.tdsBps,
          notes: inv.notes ?? "",
          items: inv.items.map((i, idx) => ({ key: idx + 1, description: i.description, sac: i.sac ?? "", quantity: i.quantity, rate: i.rate })),
        }}
      />
    </div>
  );
}
