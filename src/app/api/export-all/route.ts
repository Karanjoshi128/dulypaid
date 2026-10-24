import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Every record in the current workspace, as one JSON file. Money is in paise. */
export async function GET() {
  const { ctx } = await getAuth();
  if (!ctx) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const workspaceId = ctx.workspaceId;
  const where = { workspaceId };
  const [workspace, brands, deals, deliverables, invoices, payments, expenses, filings, fyPlans, programs, links, earnings, socials, rateCard, inquiries, activities] =
    await Promise.all([
      prisma.workspace.findUnique({
        where: { id: workspaceId },
        omit: { razorpaySubscriptionId: true, razorpayPlanId: true },
      }),
      prisma.brand.findMany({ where, include: { contacts: true } }),
      prisma.deal.findMany({ where }),
      prisma.deliverable.findMany({ where }),
      prisma.invoice.findMany({ where, include: { items: true } }),
      prisma.payment.findMany({ where }),
      prisma.expense.findMany({ where }),
      prisma.taxFiling.findMany({ where }),
      prisma.fyPlan.findMany({ where }),
      prisma.affiliateProgram.findMany({ where }),
      prisma.affiliateLink.findMany({ where, include: { days: true } }),
      prisma.affiliateEarning.findMany({ where }),
      prisma.socialProfile.findMany({ where }),
      prisma.rateCardItem.findMany({ where }),
      prisma.inquiry.findMany({ where, omit: { ipHash: true } }),
      prisma.activity.findMany({ where }),
    ]);
  const body = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      note: "Amounts are integer paise (₹1 = 100). Percentages are basis points (18% = 1800).",
      workspace,
      brands,
      deals,
      deliverables,
      invoices,
      payments,
      expenses,
      filings,
      fyPlans,
      programs,
      links,
      earnings,
      socials,
      rateCard,
      inquiries,
      activities,
    },
    null,
    2,
  );
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${ctx.workspace.handle}-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
