import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { computeBreakdown, type Breakdown } from "@/lib/finance";
import { dateToISO, fyRange, todayISO } from "@/lib/dates";
import {
  dealPayStatus,
  daysLate,
  expectedDueOn,
  invoicePayStatus,
  type PayStatus,
} from "@/lib/status";
import type { SupplyType } from "@/lib/gst";

export const dealInclude = {
  brand: { select: { id: true, name: true, kind: true, stateCode: true } },
  invoices: {
    where: { status: { in: ["ISSUED", "SENT"] } },
    select: { id: true, number: true, issueOn: true, dueOn: true, total: true, settled: true, tdsExpected: true },
    orderBy: { issueOn: "asc" },
  },
  payments: { select: { amount: true, tdsDeducted: true } },
  deliverables: { select: { status: true, type: true, quantity: true } },
} satisfies Prisma.DealInclude;

type DealWithMoney = Prisma.DealGetPayload<{ include: typeof dealInclude }>;

export interface DealRow {
  id: string;
  title: string;
  stage: string;
  platforms: string[];
  brand: { id: string; name: string };
  bookedOn: string;
  goLiveOn: string | null;
  amount: number;
  breakdown: Breakdown;
  termsDays: number;
  termsFrom: "INVOICE" | "GO_LIVE";
  invoiceOn: string | null;
  dueOn: string | null;
  dueIsExpected: boolean;
  invoiced: number;
  received: number;
  outstanding: number;
  payStatus: PayStatus;
  daysLate: number;
  deliverables: { total: number; live: number };
  isBarter: boolean;
}

export function toDealRow(d: DealWithMoney, today: string, leadDays: number): DealRow {
  const breakdown = computeBreakdown({
    amount: d.amount,
    agencyFeeBps: d.agencyFeeBps,
    agencyFeeMode: d.agencyFeeMode,
    tdsBps: d.tdsBps,
    gstBps: d.gstBps,
    supplyType: d.supplyType as SupplyType,
  });
  const invStatuses = d.invoices.map((i) =>
    invoicePayStatus({ total: i.total, settled: i.settled, dueOn: dateToISO(i.dueOn) }, today, leadDays),
  );
  const unpaid = d.invoices.filter((_, idx) => invStatuses[idx] !== "PAID");
  const nextDue = unpaid
    .map((i) => dateToISO(i.dueOn))
    .filter((x): x is string => Boolean(x))
    .sort()[0];
  const expected = expectedDueOn(d.termsFrom, dateToISO(d.goLiveOn), d.paymentTermsDays);
  const dueOn = d.invoices.length ? nextDue ?? null : expected;
  const invoiced = d.invoices.reduce((s, i) => s + i.total, 0);
  const settled = d.invoices.reduce((s, i) => s + i.settled, 0);
  const payStatus = d.stage === "LOST" ? "NOT_INVOICED" : dealPayStatus(invStatuses);
  return {
    id: d.id,
    title: d.title,
    stage: d.stage,
    platforms: d.platforms,
    brand: { id: d.brand.id, name: d.brand.name },
    bookedOn: dateToISO(d.bookedOn),
    goLiveOn: dateToISO(d.goLiveOn),
    amount: d.amount,
    breakdown,
    termsDays: d.paymentTermsDays,
    termsFrom: d.termsFrom,
    invoiceOn: d.invoices[0] ? dateToISO(d.invoices[0].issueOn) : null,
    dueOn,
    dueIsExpected: d.invoices.length === 0 && Boolean(expected),
    invoiced,
    received: d.payments.reduce((s, p) => s + p.amount, 0),
    outstanding: Math.max(0, invoiced - settled),
    payStatus,
    daysLate: payStatus === "OVERDUE" && dueOn ? daysLate(dueOn, today) : 0,
    deliverables: {
      total: d.deliverables.length,
      live: d.deliverables.filter((v) => v.status === "LIVE").length,
    },
    isBarter: d.isBarter,
  };
}

export async function listDeals(
  workspaceId: string,
  leadDays: number,
  opts: { fy?: string | null; q?: string | null; brandId?: string } = {},
): Promise<DealRow[]> {
  const where: Prisma.DealWhereInput = { workspaceId };
  if (opts.fy) {
    const { start, end } = fyRange(opts.fy);
    where.bookedOn = { gte: new Date(`${start}T00:00:00Z`), lte: new Date(`${end}T00:00:00Z`) };
  }
  if (opts.brandId) where.brandId = opts.brandId;
  if (opts.q?.trim()) {
    const contains = { contains: opts.q.trim(), mode: "insensitive" as const };
    where.OR = [{ title: contains }, { brand: { name: contains } }];
  }
  const deals = await prisma.deal.findMany({
    where,
    include: dealInclude,
    orderBy: [{ bookedOn: "desc" }, { createdAt: "desc" }],
  });
  const today = todayISO();
  return deals.map((d) => toDealRow(d, today, leadDays));
}

