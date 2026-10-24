import type { Metadata } from "next";
import { can, pageCtx } from "@/lib/auth";
import { DefaultsForm } from "../settings-forms";

export const metadata: Metadata = { title: "Deal defaults" };
export const dynamic = "force-dynamic";

export default async function DefaultsSettings() {
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  if (!can(ctx.role, "settings")) return <p className="text-muted-foreground text-sm">Only owners and managers can change defaults.</p>;
  return (
    <DefaultsForm
      initial={{
        agencyName: ws.agencyName ?? "",
        defaultAgencyFeeBps: ws.defaultAgencyFeeBps,
        defaultAgencyMode: ws.defaultAgencyMode,
        defaultTdsPreset: ws.defaultTdsPreset,
        defaultTdsBps: ws.defaultTdsBps,
        defaultGstBps: ws.defaultGstBps,
        defaultTermsDays: ws.defaultTermsDays,
        defaultTermsFrom: ws.defaultTermsFrom,
        reminderLeadDays: ws.reminderLeadDays,
        msmeBankRateBps: ws.msmeBankRateBps,
        trackAdvanceTax: ws.trackAdvanceTax,
        itrDueOn: ws.itrDueOn,
      }}
    />
  );
}
