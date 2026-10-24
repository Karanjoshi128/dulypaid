import type { Metadata } from "next";
import Link from "next/link";
import { Handshake, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/page-header";
import { FilterTabs, ListToolbar } from "@/components/list-toolbar";
import { can, pageCtx } from "@/lib/auth";
import { currentFY, isValidFY, recentFYs } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { listDeals, type DealRow } from "@/lib/server/deals";
import type { PayStatus } from "@/lib/status";
import { DealsTable } from "./deals-table";
import { DealsBoard } from "./deals-board";

export const metadata: Metadata = { title: "Deals" };
export const dynamic = "force-dynamic";

const TABS: { value: string; label: string; match: (r: DealRow) => boolean; tone?: "late" | "due" }[] = [
  { value: "all", label: "All", match: () => true },
  { value: "NOT_INVOICED", label: "Not invoiced", match: (r) => r.payStatus === "NOT_INVOICED" && r.stage !== "LOST" && r.stage !== "INBOUND" && r.stage !== "NEGOTIATING" },
  { value: "AWAITING", label: "Awaiting payment", match: (r) => r.payStatus === "AWAITING" },
  { value: "DUE_SOON", label: "Due soon", match: (r) => r.payStatus === "DUE_SOON", tone: "due" },
  { value: "OVERDUE", label: "Overdue", match: (r) => r.payStatus === "OVERDUE", tone: "late" },
  { value: "PARTIAL", label: "Partially paid", match: (r) => r.payStatus === "PARTIAL" },
  { value: "PAID", label: "Paid", match: (r) => r.payStatus === "PAID" },
  { value: "PIPELINE", label: "Pipeline", match: (r) => r.stage === "INBOUND" || r.stage === "NEGOTIATING" },
];

export default async function DealsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; fy?: string; q?: string; view?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  const fy = sp.fy === "all" ? null : sp.fy && isValidFY(sp.fy) ? sp.fy : currentFY();
  const rows = await listDeals(ctx.workspaceId, ctx.workspace.reminderLeadDays, { fy, q: sp.q });
  const status = TABS.some((t) => t.value === sp.status) ? sp.status! : "all";
  const tab = TABS.find((t) => t.value === status)!;
  const filtered = rows.filter(tab.match);
  const board = sp.view === "board";
  const canWrite = can(ctx.role, "write");

  const live = rows.filter((r) => r.stage !== "LOST");
  const booked = live.reduce((s, r) => s + r.amount, 0);
  const outstanding = live.reduce((s, r) => s + r.outstanding, 0);
  const overdue = live.filter((r) => r.payStatus === "OVERDUE").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow={<>Brand deals · {fy ? `FY ${fy}` : "All years"}</>}
        title={
          <>
            Every deal, <em>on the books.</em>
          </>
        }
        description={
          rows.length === 0
            ? "Add the deals you've locked. Payment dates, TDS and GST are worked out for each one."
            : `${live.length} deal${live.length === 1 ? "" : "s"} worth ${formatINR(booked)}. ${formatINR(outstanding)} outstanding${overdue ? `, ${overdue} overdue` : ""}.`
        }
        actions={
          canWrite && (
            <Button render={<Link href="/deals/new" />}>
              <Plus /> New deal
            </Button>
          )
        }
      />

      <ListToolbar
        placeholder="Search brand or campaign"
        fys={recentFYs(5)}
        currentFy={fy ?? "all"}
        views={[
          { value: "table", label: "Ledger", icon: "rows" },
          { value: "board", label: "Pipeline", icon: "board" },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title={sp.q ? "No deals match that." : "No deals yet."}
          body={
            sp.q
              ? "Try another brand or campaign name, or switch the year."
              : "Start with the deal you're working on now. It takes a minute, and you can paste the brand's email to fill it in."
          }
          action={
            canWrite && !sp.q && (
              <Button render={<Link href="/deals/new" />}>
                <Plus /> Add your first deal
              </Button>
            )
          }
        />
      ) : board ? (
        <DealsBoard
          canWrite={canWrite}
          cards={rows.map((r) => ({
            id: r.id,
            title: r.title,
            stage: r.stage,
            brand: r.brand.name,
            amount: r.amount,
            net: r.breakdown.netReceivable,
            payStatus: r.payStatus as PayStatus,
            daysLate: r.daysLate,
            dueOn: r.dueOn,
            deliverables: r.deliverables,
          }))}
        />
      ) : (
        <div className="space-y-4">
          <FilterTabs
            basePath="/deals"
            current={status}
            keep={{ fy: sp.fy, q: sp.q }}
            tabs={TABS.map((t) => ({ value: t.value, label: t.label, count: rows.filter(t.match).length, tone: t.tone }))}
          />
          {filtered.length === 0 ? (
            <p className="text-muted-foreground py-10 text-center text-sm">Nothing in this view.</p>
          ) : (
            <DealsTable rows={filtered} />
          )}
        </div>
      )}
    </div>
  );
}
