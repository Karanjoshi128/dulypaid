import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/page-header";
import { FilterTabs, ListToolbar } from "@/components/list-toolbar";
import { BrandMonogram, Money, PayStatusPill, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentFY, dateToISO, formatDay, fyRange, isValidFY, recentFYs, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { invoicePayStatus, type PayStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Invoices" };
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  number: string | null;
  status: string;
  brand: string;
  campaign: string | null;
  issueOn: string;
  dueOn: string | null;
  total: number;
  gst: number;
  settled: number;
  /** READY: issued but not sent, shared or opened yet (and nothing paid). */
  pay: PayStatus | "DRAFT" | "READY" | "CANCELLED";
};

const TABS: { value: string; label: string; match: (r: Row) => boolean; tone?: "late" | "due" }[] = [
  { value: "all", label: "All", match: () => true },
  { value: "DRAFT", label: "Drafts", match: (r) => r.pay === "DRAFT" },
  { value: "READY", label: "To send", match: (r) => r.pay === "READY" },
  { value: "AWAITING", label: "Awaiting", match: (r) => r.pay === "AWAITING" },
  { value: "DUE_SOON", label: "Due soon", match: (r) => r.pay === "DUE_SOON", tone: "due" },
  { value: "OVERDUE", label: "Overdue", match: (r) => r.pay === "OVERDUE", tone: "late" },
  { value: "PARTIAL", label: "Partially paid", match: (r) => r.pay === "PARTIAL" },
  { value: "PAID", label: "Paid", match: (r) => r.pay === "PAID" },
  { value: "CANCELLED", label: "Cancelled", match: (r) => r.pay === "CANCELLED" },
];

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; fy?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  const fy = sp.fy === "all" ? null : sp.fy && isValidFY(sp.fy) ? sp.fy : currentFY();
  const today = todayISO();
  const range = fy ? fyRange(fy) : null;
  const q = sp.q?.trim();
  const invoices = await prisma.invoice.findMany({
    where: {
      workspaceId: ctx.workspaceId,
      ...(range ? { issueOn: { gte: new Date(`${range.start}T00:00:00Z`), lte: new Date(`${range.end}T00:00:00Z`) } } : {}),
      ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { brand: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    },
    include: { brand: { select: { name: true } }, deal: { select: { title: true } } },
    orderBy: [{ issueOn: "desc" }, { seq: "desc" }],
  });
  const rows: Row[] = invoices.map((i) => {
    const pay =
      i.status === "DRAFT" || i.status === "CANCELLED"
        ? i.status
        : invoicePayStatus({ total: i.total, settled: i.settled, dueOn: dateToISO(i.dueOn) }, today, ctx.workspace.reminderLeadDays);
    const unsent = i.status === "ISSUED" && i.viewCount === 0 && !i.brandPaidAt;
    return {
      id: i.id,
      number: i.number,
      status: i.status,
      brand: i.brand.name,
      campaign: i.deal?.title ?? null,
      issueOn: dateToISO(i.issueOn),
      dueOn: dateToISO(i.dueOn),
      total: i.total,
      gst: i.cgst + i.sgst + i.igst,
      settled: i.settled,
      pay: unsent && pay === "AWAITING" ? "READY" : pay,
    };
  });
  const status = TABS.some((t) => t.value === sp.status) ? sp.status! : "all";
  const shown = rows.filter(TABS.find((t) => t.value === status)!.match);
  const live = rows.filter((r) => r.pay !== "DRAFT" && r.pay !== "CANCELLED");
  const invoiced = live.reduce((s, r) => s + r.total, 0);
  const gst = live.reduce((s, r) => s + r.gst, 0);
  const outstanding = live.reduce((s, r) => s + Math.max(0, r.total - r.settled), 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow={<>Invoices · {fy ? `FY ${fy}` : "All years"}</>}
        title={
          <>
            Billed, <em>in order.</em>
          </>
        }
        description={
          live.length
            ? `${formatINR(invoiced)} invoiced, ${formatINR(gst)} of it GST. ${formatINR(outstanding)} still to collect.`
            : "GST invoices numbered in sequence for each financial year."
        }
        actions={
          can(ctx.role, "write") && (
            <Button render={<Link href="/invoices/new" />}>
              <Plus /> New invoice
            </Button>
          )
        }
      />
      <ListToolbar placeholder="Search number or brand" fys={recentFYs(5)} currentFy={fy ?? "all"} />

      {rows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices here."
          body="Create invoices from a deal so the amount, TDS and due date fill themselves in."
          action={
            <Button render={<Link href="/deals" />} variant="outline">
              Go to deals
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <FilterTabs
            basePath="/invoices"
            current={status}
            keep={{ fy: sp.fy, q: sp.q }}
            tabs={TABS.map((t) => ({ value: t.value, label: t.label, count: rows.filter(t.match).length, tone: t.tone })).filter(
              // "To send" only shows up when something is waiting to go out.
              (t) => t.value !== "READY" || t.count > 0 || status === "READY",
            )}
          />
          {shown.length === 0 ? (
            <p className="text-muted-foreground py-10 text-center text-sm">Nothing in this view.</p>
          ) : (
            <div className="bg-card overflow-hidden rounded-2xl border">
              <ul className="@container divide-y">
                {shown.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/invoices/${r.id}`}
                      className={cn(
                        "hover:bg-accent/50 grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors sm:px-5 @4xl:grid-cols-[2.25rem_minmax(0,1.2fr)_9rem_8rem_8rem_8.5rem]",
                        r.pay === "OVERDUE" && "bg-late/[0.035]",
                      )}
                    >
                      <BrandMonogram name={r.brand} className="size-9 rounded-lg text-[0.625rem] @max-4xl:row-span-2" />
                      <div className="min-w-0">
                        <div className="figure truncate text-sm font-medium">{r.number ?? "Draft"}</div>
                        <div className="text-muted-foreground truncate text-xs">
                          {r.brand}
                          {r.campaign ? ` · ${r.campaign}` : ""}
                        </div>
                      </div>
                      <div className="figure text-muted-foreground hidden text-xs @4xl:block">{formatDay(r.issueOn)}</div>
                      <div className={cn("figure hidden text-xs @4xl:block", r.pay === "OVERDUE" ? "text-late-ink" : "text-muted-foreground")}>
                        {r.dueOn ? `due ${formatDay(r.dueOn)}` : "-"}
                      </div>
                      <Money paise={r.total} className="text-right text-sm" />
                      <div className="flex justify-end @max-4xl:col-start-2 @max-4xl:col-end-4 @max-4xl:justify-between">
                        <span className="text-muted-foreground figure text-xs @4xl:hidden">
                          {r.dueOn ? `due ${formatDay(r.dueOn)}` : formatDay(r.issueOn)}
                        </span>
                        {r.pay === "DRAFT" ? (
                          <StatusPill tone="muted">Draft</StatusPill>
                        ) : r.pay === "READY" ? (
                          <StatusPill tone="brand">Ready to send</StatusPill>
                        ) : r.pay === "CANCELLED" ? (
                          <StatusPill tone="muted">Cancelled</StatusPill>
                        ) : (
                          <PayStatusPill status={r.pay} />
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
