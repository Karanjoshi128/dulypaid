import { PageHeader } from "@/components/page-header";
import { pageCtx } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await pageCtx();
  return <PageHeader eyebrow="Overview" title={<>Hello, <em>{ctx.workspace.name}.</em></>} />;
}
