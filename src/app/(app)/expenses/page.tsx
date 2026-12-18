import type { Metadata } from "next";
import { Download, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Section } from "@/components/page-header";
import { ListToolbar } from "@/components/list-toolbar";
import { Money } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentFY, dateToISO, formatDay, fyRange, isValidFY, recentFYs, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { EXPENSE_CATEGORY_LABEL } from "@/lib/labels";
import { AddExpenseButton, ExpenseRowMenu } from "./expense-dialog";

export const metadata: Metadata = { title: "Expenses" };
export const dynamic = "force-dynamic";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ fy?: string; q?: string; new?: string }> }) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  const fy = sp.fy && isValidFY(sp.fy) ? sp.fy : currentFY();
  const range = fyRange(fy);
  const today = todayISO();
  const canWrite = can(ctx.role, "write");
  const q = sp.q?.trim();

  const [expenses, deals] = await Promise.all([
    prisma.expense.findMany({
      where: {
        workspaceId: ctx.workspaceId,
        spentOn: { gte: new Date(`${range.start}T00:00:00Z`), lte: new Date(`${range.end}T00:00:00Z`) },
        ...(q ? { OR: [{ vendor: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }] } : {}),
      },
      include: { deal: { select: { id: true, title: true } } },
      orderBy: { spentOn: "desc" },
    }),
    prisma.deal.findMany({
      where: { workspaceId: ctx.workspaceId, stage: { not: "LOST" } },
      select: { id: true, title: true, brand: { select: { name: true } } },
      orderBy: { bookedOn: "desc" },
      take: 100,
    }),
  ]);
  const dealOptions = deals.map((d) => ({ id: d.id, label: `${d.brand.name}: ${d.title}` }));
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const gst = expenses.reduce((s, e) => s + e.gstAmount, 0);
  const byCat = Object.entries(
    expenses.reduce<Record<string, number>>((acc, e) => ((acc[e.category] = (acc[e.category] ?? 0) + e.amount - e.gstAmount), acc), {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(1, ...byCat.map(([, v]) => v));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow={<>Expenses · FY {fy}</>}
        title={
          <>
            What it costs to <em>create.</em>
          </>
        }
        description={
          expenses.length
            ? `${formatINR(total)} spent, ${formatINR(gst)} of it GST you may be able to claim back.`
            : "Gear, editors, software and travel. Logged here, they lower your taxable profit."
        }
        actions={
          <>
            <Button render={<a href={`/api/export/expenses?fy=${fy}`} />} variant="outline">
              <Download /> CSV
            </Button>
            {canWrite && <AddExpenseButton deals={dealOptions} today={today} autoOpen={sp.new === "1"} />}
          </>
        }
      />
      <ListToolbar placeholder="Search vendor or note" fys={recentFYs(4)} currentFy={fy} allowAllFy={false} />

      {expenses.length === 0 ? (
        <EmptyState icon={Receipt} title="No expenses this year." body="Add your camera, editor fees, Adobe and travel. Your CA will thank you in July." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
          <div className="bg-card min-w-0 overflow-hidden rounded-2xl border">
            <ul className="divide-y">
              {expenses.map((e) => (
                <li key={e.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                  <span className="figure text-muted-foreground w-16 shrink-0 text-xs">{formatDay(e.spentOn).replace(/ \d{4}$/, "")}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{e.vendor}</div>
                    <div className="text-muted-foreground truncate text-xs">
                      {EXPENSE_CATEGORY_LABEL[e.category]}
                      {e.description ? ` · ${e.description}` : ""}
                      {e.deal ? ` · ${e.deal.title}` : ""}
                    </div>
                  </div>
                  <div className="text-right">
                    <Money paise={e.amount} className="text-sm" />
                    {e.gstAmount > 0 && <div className="text-muted-foreground text-[0.6875rem]">GST {formatINR(e.gstAmount)}</div>}
                  </div>
                  {canWrite && (
                    <ExpenseRowMenu
                      deals={dealOptions}
                      today={today}
                      value={{
                        id: e.id,
                        spentOn: dateToISO(e.spentOn),
                        category: e.category,
                        vendor: e.vendor,
                        description: e.description ?? "",
                        amount: e.amount,
                        gstAmount: e.gstAmount,
                        dealId: e.dealId ?? "",
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>
          <Section title="By category" description="Excluding GST.">
            <ul className="space-y-3">
              {byCat.map(([cat, v]) => (
                <li key={cat}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate">{EXPENSE_CATEGORY_LABEL[cat as keyof typeof EXPENSE_CATEGORY_LABEL]}</span>
                    <Money paise={v} className="text-muted-foreground shrink-0 text-xs" />
                  </div>
                  <div className="bg-muted mt-1.5 h-1 overflow-hidden rounded-full">
                    <div className="bg-chart-ink h-full rounded-full" style={{ width: `${(v / maxCat) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}
    </div>
  );
}
