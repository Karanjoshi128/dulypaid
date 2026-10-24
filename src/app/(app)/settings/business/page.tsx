import type { Metadata } from "next";
import { can, pageCtx } from "@/lib/auth";
import { BusinessForm } from "../settings-forms";

export const metadata: Metadata = { title: "Business details" };
export const dynamic = "force-dynamic";

export default async function BusinessSettings() {
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  if (!can(ctx.role, "settings")) return <p className="text-muted-foreground text-sm">Only owners and managers can change business details.</p>;
  return (
    <BusinessForm
      initial={{
        legalName: ws.legalName ?? "",
        pan: ws.pan ?? "",
        gstRegistered: ws.gstRegistered,
        gstin: ws.gstin ?? "",
        gstFrequency: ws.gstFrequency,
        stateCode: ws.stateCode ?? "",
        addressLine1: ws.addressLine1 ?? "",
        addressLine2: ws.addressLine2 ?? "",
        city: ws.city ?? "",
        pincode: ws.pincode ?? "",
        businessEmail: ws.businessEmail ?? "",
        phone: ws.phone ?? "",
        msmeRegistered: ws.msmeRegistered,
        udyamNumber: ws.udyamNumber ?? "",
      }}
    />
  );
}
