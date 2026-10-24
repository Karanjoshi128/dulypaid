import type { Metadata } from "next";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentFY } from "@/lib/dates";
import { InvoicingForm } from "../settings-forms";

export const metadata: Metadata = { title: "Invoicing" };
export const dynamic = "force-dynamic";

export default async function InvoicingSettings() {
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  if (!can(ctx.role, "settings")) return <p className="text-muted-foreground text-sm">Only owners and managers can change invoicing.</p>;
  const fy = currentFY();
  const counter = await prisma.invoiceCounter.findUnique({ where: { workspaceId_fy: { workspaceId: ws.id, fy } } });
  return (
    <InvoicingForm
      fy={fy}
      nextSeq={(counter?.lastSeq ?? 0) + 1}
      initial={{
        invoicePrefix: ws.invoicePrefix,
        sacCode: ws.sacCode,
        signatoryName: ws.signatoryName ?? "",
        bankName: ws.bankName ?? "",
        bankAccountName: ws.bankAccountName ?? "",
        bankAccountNumber: ws.bankAccountNumber ?? "",
        bankIfsc: ws.bankIfsc ?? "",
        upiId: ws.upiId ?? "",
        invoiceNotes: ws.invoiceNotes ?? "",
      }}
    />
  );
}
