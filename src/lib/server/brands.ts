import "server-only";
import { prisma } from "@/lib/prisma";
import { dateToISO, diffDays, instantToISO } from "@/lib/dates";

export interface BrandStats {
  id: string;
  name: string;
  kind: string;
  stateCode: string | null;
  gstin: string | null;
  archived: boolean;
  deals: number;
  booked: number;
  outstanding: number;
  received: number;
  avgDaysToPay: number | null;
  lastDealOn: string | null;
}

export async function brandStats(workspaceId: string, opts: { includeArchived?: boolean; q?: string | null } = {}): Promise<BrandStats[]> {
  const brands = await prisma.brand.findMany({
    where: {
      workspaceId,
      ...(opts.includeArchived ? {} : { archivedAt: null }),
      ...(opts.q?.trim() ? { name: { contains: opts.q.trim(), mode: "insensitive" as const } } : {}),
    },
    select: {
      id: true,
      name: true,
      kind: true,
      stateCode: true,
      gstin: true,
      archivedAt: true,
      deals: { where: { stage: { not: "LOST" } }, select: { amount: true, bookedOn: true, payments: { select: { amount: true } } } },
      invoices: {
        where: { status: { in: ["ISSUED", "SENT"] } },
        select: { total: true, settled: true, issueOn: true, paidAt: true },
      },
    },
    orderBy: { name: "asc" },
  });
  return brands.map((b) => {
    const paid = b.invoices.filter((i) => i.paidAt);
    const avg =
      paid.length > 0
        ? Math.round(paid.reduce((s, i) => s + diffDays(instantToISO(i.paidAt!), dateToISO(i.issueOn)), 0) / paid.length)
        : null;
    const last = b.deals.map((d) => dateToISO(d.bookedOn)).sort().pop() ?? null;
    return {
      id: b.id,
      name: b.name,
      kind: b.kind,
      stateCode: b.stateCode,
      gstin: b.gstin,
      archived: Boolean(b.archivedAt),
      deals: b.deals.length,
      booked: b.deals.reduce((s, d) => s + d.amount, 0),
      received: b.deals.reduce((s, d) => s + d.payments.reduce((x, p) => x + p.amount, 0), 0),
      outstanding: b.invoices.reduce((s, i) => s + Math.max(0, i.total - i.settled), 0),
      avgDaysToPay: avg,
      lastDealOn: last,
    };
  });
}
