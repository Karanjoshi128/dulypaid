import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDays, isISODate, todayISO } from "@/lib/dates";
import { features } from "@/lib/env";
import { getLimits } from "@/lib/server/plan";
import { DealForm, type DealFormValues } from "../deal-form";
import type { PlatformId } from "@/lib/labels";

export const metadata: Metadata = { title: "New deal" };
export const dynamic = "force-dynamic";

export default async function NewDealPage({
  searchParams,
}: {
  searchParams: Promise<{ brand?: string; date?: string }>;
}) {
  const ctx = await pageCtx();
  if (!can(ctx.role, "write")) redirect("/deals");
  const { brand: brandId, date } = await searchParams;
  const ws = ctx.workspace;
  const brands = (
    await prisma.brand.findMany({
      where: { workspaceId: ws.id, archivedAt: null },
      select: {
        id: true,
        name: true,
        stateCode: true,
        contacts: { select: { name: true }, orderBy: [{ isBilling: "desc" }, { createdAt: "asc" }], take: 1 },
      },
      orderBy: { name: "asc" },
    })
  ).map(({ contacts, ...b }) => ({ ...b, contactName: contacts[0]?.name ?? null }));
  const preset = brandId ? brands.find((b) => b.id === brandId) : undefined;
  const today = todayISO();

  const initial: DealFormValues = {
    brandName: preset?.name ?? "",
    title: "",
    stage: "CONFIRMED",
    platforms: ["INSTAGRAM"] as PlatformId[],
    amount: null,
    agencyFeeBps: ws.defaultAgencyFeeBps,
    agencyFeeMode: ws.defaultAgencyMode,
    agencyName: ws.agencyName ?? "",
    tdsPreset: ws.defaultTdsPreset,
    tdsBps: ws.defaultTdsBps,
    gstBps: ws.defaultGstBps,
    supplyType: "AUTO",
    paymentTermsDays: ws.defaultTermsDays,
    termsFrom: ws.defaultTermsFrom,
    bookedOn: today,
    goLiveOn: date && isISODate(date) ? date : addDays(today, 14),
    isBarter: false,
    exclusivityUntil: null,
    usageRightsUntil: null,
    briefUrl: "",
    notes: "",
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        back={{ href: "/deals", label: "Deals" }}
        eyebrow="New deal"
        title={
          <>
            Lock in a <em>deal.</em>
          </>
        }
        description="Brand, campaign and amount are all you need. Dulypaid works out your agency fee, TDS, GST and what reaches your bank."
      />
      <DealForm
        initial={initial}
        brands={brands}
        workspace={{ gstRegistered: ws.gstRegistered, stateCode: ws.stateCode }}
        aiEnabled={features.ai() && getLimits(ws).aiImport}
      />
    </div>
  );
}
