import type { Metadata } from "next";
import Link from "next/link";
import { Handshake, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/page-header";
import { FilterTabs, ListToolbar } from "@/components/list-toolbar";
import { can, pageCtx } from "@/lib/auth";
import { currentFY, isValidFY, recentFYs } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { features } from "@/lib/env";
import { getLimits } from "@/lib/server/plan";
import { listDeals, type DealRow } from "@/lib/server/deals";
import type { PayStatus } from "@/lib/status";
import { DealsTable } from "./deals-table";
import { DealsBoard } from "./deals-board";

export const metadata: Metadata = { title: "Deals" };
export const dynamic = "force-dynamic";

const isPipeline = (r: DealRow) => r.stage === "INBOUND" || r.stage === "NEGOTIATING";

/** A few plain filters; "Overdue" only shows up when something is. */
const TABS: { value: string; label: string; match: (r: DealRow) => boolean; tone?: "late" | "due"; hideEmpty?: boolean }[] = [
  { value: "all", label: "All", match: () => true },
  { value: "PIPELINE", label: "In talks", match: isPipeline },
  { value: "NOT_INVOICED", label: "To invoice", match: (r) => r.payStatus === "NOT_INVOICED" && r.stage !== "LOST" && !isPipeline(r) },
  { value: "AWAITING", label: "Awaiting payment", match: (r) => ["AWAITING", "DUE_SOON", "PARTIAL", "OVERDUE"].includes(r.payStatus) },
  { value: "OVERDUE", label: "Overdue", match: (r) => r.payStatus === "OVERDUE", tone: "late", hideEmpty: true },
  { value: "PAID", label: "Paid", match: (r) => r.payStatus === "PAID" },
];
/** Older links used finer filters; they land on the nearest one. */
const LEGACY_TABS: Record<string, string> = { DUE_SOON: "AWAITING", PARTIAL: "AWAITING" };

export default async function DealsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; fy?: string; q?: string; view?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  const fy = sp.fy === "all" ? null : sp.fy && isValidFY(sp.fy) ? sp.fy : currentFY();
  const rows = await listDeals(ctx.workspaceId, ctx.workspace.reminderLeadDays, { fy, q: sp.q });
  const wanted = sp.status ? (LEGACY_TABS[sp.status] ?? sp.status) : "all";
  const status = TABS.some((t) => t.value === wanted) ? wanted : "all";
  const tab = TABS.find((t) => t.value === status)!;
  const filtered = rows.filter(tab.match);
  const board = sp.view === "board";
  const canWrite = can(ctx.role, "write");
  const aiEnabled = features.ai() && getLimits(ctx.workspace).aiImport;

  const live = rows.filter((r) => r.stage !== "LOST");
  const booked = live.reduce((s, r) => s + r.amount, 0);
  const outstanding = live.reduce((s, r) => s + r.outstanding, 0);
  const overdue = live.filter((r) => r.payStatus === "OVERDUE").length;
  const received = live.reduce((s, r) => s + r.received, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow={<>Brand deals · {fy ? `FY ${fy}` : "All years"}</>}
        title={
          rows.length === 0 ? (
            <>
              Every deal, <em>on the books.</em>
            </>
          ) : outstanding > 0 ? (
            <>
              {formatINR(outstanding)} still to come in.{" "}
              {overdue ? (
                <em className="late block">{overdue === 1 ? "One deal is late." : `${overdue} deals are late.`}</em>
              ) : (
                <em className="block">Nothing is late.</em>
              )}
            </>
          ) : (
            <>
              Every deal, <em>paid up.</em>
            </>
          )
        }
        description={
          rows.length === 0
            ? sp.q
              ? "Nothing matches that search."
              : "Add the deals you've agreed. Payment dates, TDS and GST are worked out for each one."
            : `${live.length} deal${live.length === 1 ? "" : "s"} ${fy ? `in FY ${fy}` : "across all years"}, worth ${formatINR(booked)} booked${received > 0 ? `. ${formatINR(received)} is already in your bank` : ""}.`
        }
        actions={
          canWrite && (
            <Button render={<Link href="/deals/new" />} className="max-sm:hidden">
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
          { value: "table", label: "List", icon: "rows" },
          { value: "board", label: "Board", icon: "board" },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title={sp.q ? "No deals match that." : "No deals yet."}
          body={
            sp.q
              ? "Try another brand or campaign name, or switch the year."
              : aiEnabled
                ? "Start with the deal you're working on now. It takes a minute, and you can paste the brand's email to fill it in."
                : "Start with the deal you're working on now. Brand, campaign and amount are all it takes."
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
            outstanding: r.outstanding,
            payStatus: r.payStatus as PayStatus,
            daysLate: r.daysLate,
            dueOn: r.dueOn,
            dueIsExpected: r.dueIsExpected,
            deliverables: r.deliverables,
          }))}
        />
      ) : (
        <div className="space-y-4">
          <FilterTabs
            basePath="/deals"
            current={status}
            keep={{ fy: sp.fy, q: sp.q }}
            tabs={TABS.map((t) => ({ ...t, count: rows.filter(t.match).length }))
              .filter((t) => !t.hideEmpty || t.count > 0 || t.value === status)
              .map(({ value, label, count, tone }) => ({ value, label, count, tone }))}
          />
          {filtered.length === 0 ? (
            <p className="text-muted-foreground bg-card rounded-[22px] border-[1.5px] border-dashed py-10 text-center text-sm font-medium">
              Nothing in this view.
            </p>
          ) : (
            <DealsTable rows={filtered} />
          )}
        </div>
      )}
    </div>
  );
}
