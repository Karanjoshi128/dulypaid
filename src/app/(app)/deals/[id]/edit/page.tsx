import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateToISO } from "@/lib/dates";
import { DealForm, type DealFormValues } from "../../deal-form";
import type { PlatformId, Stage } from "@/lib/labels";

export const metadata: Metadata = { title: "Edit deal" };
export const dynamic = "force-dynamic";

export default async function EditDealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await pageCtx();
  if (!can(ctx.role, "write")) redirect(`/deals/${id}`);
  const ws = ctx.workspace;
  const [deal, brands] = await Promise.all([
    prisma.deal.findFirst({ where: { id, workspaceId: ws.id }, include: { brand: { select: { name: true } } } }),
    prisma.brand.findMany({
      where: { workspaceId: ws.id, archivedAt: null },
      select: { id: true, name: true, stateCode: true },
      orderBy: { name: "asc" },
    }),
  ]);
  if (!deal) notFound();

  const initial: DealFormValues = {
    id: deal.id,
    brandName: deal.brand.name,
    title: deal.title,
    stage: deal.stage as Stage,
    platforms: deal.platforms as PlatformId[],
    amount: deal.amount,
    agencyFeeBps: deal.agencyFeeBps,
    agencyFeeMode: deal.agencyFeeMode,
    agencyName: deal.agencyName ?? "",
    tdsPreset: deal.tdsPreset,
    tdsBps: deal.tdsBps,
    gstBps: deal.gstBps,
    supplyType: deal.supplyType,
    paymentTermsDays: deal.paymentTermsDays,
    termsFrom: deal.termsFrom,
    bookedOn: dateToISO(deal.bookedOn),
    goLiveOn: dateToISO(deal.goLiveOn),
    isBarter: deal.isBarter,
    exclusivityUntil: dateToISO(deal.exclusivityUntil),
    usageRightsUntil: dateToISO(deal.usageRightsUntil),
    briefUrl: deal.briefUrl ?? "",
    notes: deal.notes ?? "",
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        back={{ href: `/deals/${deal.id}`, label: deal.title }}
        eyebrow={`Edit · ${deal.brand.name}`}
        title={
          <>
            Edit <em>{deal.title}</em>
          </>
        }
        description="Changes here don't touch invoices already issued: those keep the numbers they were issued with."
      />
      <DealForm
        initial={initial}
        brands={brands}
        workspace={{ gstRegistered: ws.gstRegistered, stateCode: ws.stateCode }}
        aiEnabled={false}
        defaults={{
          agencyFeeMode: ws.defaultAgencyMode,
          tdsPreset: ws.defaultTdsPreset,
          paymentTermsDays: ws.defaultTermsDays,
          termsFrom: ws.defaultTermsFrom,
        }}
      />
    </div>
  );
}
