import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentFY } from "@/lib/dates";
import { Card, DangerZone } from "../settings-forms";

export const metadata: Metadata = { title: "Data" };
export const dynamic = "force-dynamic";

export default async function DataSettings() {
  const ctx = await pageCtx();
  const owners = await prisma.membership.count({ where: { workspaceId: ctx.workspaceId, role: "OWNER" } });
  const fy = currentFY();
  return (
    <>
      <Card
        title="Your data"
        description="It's yours. Download everything as JSON, or year-wise spreadsheets from Reports."
      >
        <div className="flex flex-wrap gap-2">
          <Button render={<a href="/api/export-all" />} variant="outline">
            <Download /> Everything (JSON)
          </Button>
          <Button render={<a href={`/api/export/invoices?fy=${fy}`} />} variant="ghost">
            Invoices CSV
          </Button>
          <Button render={<a href={`/api/export/payments?fy=${fy}`} />} variant="ghost">
            Payments CSV
          </Button>
        </div>
      </Card>
      <DangerZone handle={ctx.workspace.handle} isOwner={can(ctx.role, "admin")} canLeave={ctx.role !== "OWNER" || owners > 1} />
    </>
  );
}
