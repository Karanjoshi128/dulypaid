import type { Metadata } from "next";
import { BellOff } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { FilterTabs } from "@/components/list-toolbar";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateToISO, todayISO } from "@/lib/dates";
import { features } from "@/lib/env";
import { syncNotifications } from "@/lib/server/notifications";
import { getLimits } from "@/lib/server/plan";
import { TAX_KIND_LABEL, type TaxKind } from "@/lib/tax-calendar";
import { ReminderList, type ReminderItem } from "./reminder-list";
import { DigestCard } from "./digest-card";

export const metadata: Metadata = { title: "Reminders" };
export const dynamic = "force-dynamic";

const TABS = [
  { value: "unread", label: "Unread" },
  { value: "all", label: "All" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "PAYMENT", label: "Payments" },
  { value: "TAX", label: "Tax & GST" },
  { value: "CAMPAIGN", label: "Campaigns" },
] as const;

const RANK = { CRITICAL: 0, WARN: 1, INFO: 2 } as const;

export default async function RemindersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const ctx = await pageCtx();
  // Always fresh here: this page is where people act on them.
  await syncNotifications(ctx.workspace);
  const rows = await prisma.notification.findMany({
    where: { workspaceId: ctx.workspaceId, resolvedAt: null },
    orderBy: [{ dueOn: "asc" }, { createdAt: "desc" }],
  });
  const items: ReminderItem[] = rows
    .map((n) => {
      const [, kind, ...rest] = n.key.split(":");
      const isTax = n.key.startsWith("tax:");
      return {
        id: n.id,
        category: n.category,
        severity: n.severity,
        subject: n.subject,
        title: n.title,
        detail: n.detail,
        href: isTax ? null : n.href,
        dueOn: dateToISO(n.dueOn),
        read: Boolean(n.readAt),
        filing:
          isTax && n.dueOn
            ? {
                kind: kind as TaxKind,
                period: rest.join(":"),
                dueOn: dateToISO(n.dueOn),
                title: n.subject ?? TAX_KIND_LABEL[kind as TaxKind],
              }
            : null,
      };
    })
    .sort((a, b) => RANK[a.severity] - RANK[b.severity] || (a.dueOn ?? "9").localeCompare(b.dueOn ?? "9"));

  const current = TABS.some((t) => t.value === tab) ? tab! : "unread";
  const match = (r: ReminderItem, t: string) =>
    t === "unread" ? !r.read : t === "all" ? true : r.category === t;
  const shown = items.filter((r) => match(r, current));
  const unread = items.filter((r) => !r.read).length;
  const overdue = items.filter((r) => r.category === "OVERDUE").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow="Reminders"
        title={
          <>
            Nothing slips <em>through.</em>
          </>
        }
        description={`Payment reminders ${ctx.workspace.reminderLeadDays} days before a due date, overdue alerts the day after. GST returns, advance tax, TDS checks, drafts, approvals, go-lives and rights ending too. ${unread} unread${overdue ? `, ${overdue} overdue` : ""}.`}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
        <div className="min-w-0 space-y-4">
          <FilterTabs
            basePath="/reminders"
            param="tab"
            current={current}
            defaultValue="unread"
            tabs={TABS.map((t) => ({
              value: t.value,
              label: t.label,
              count: items.filter((r) => match(r, t.value)).length,
              tone: t.value === "OVERDUE" ? "late" : undefined,
            }))}
          />
          {shown.length === 0 ? (
            <EmptyState
              icon={BellOff}
              title={current === "unread" ? "All caught up." : "Nothing here."}
              body={
                current === "unread"
                  ? "No unread reminders. New ones appear as dates come up."
                  : "No active reminders in this category."
              }
            />
          ) : (
            <ReminderList items={shown} today={todayISO()} canFile={can(ctx.role, "tax")} category={["OVERDUE", "PAYMENT", "TAX", "CAMPAIGN"].includes(current) ? current : undefined} />
          )}
        </div>
        <aside className="min-w-0 space-y-4">
          <DigestCard
            frequency={ctx.membership.digest}
            emailConfigured={features.email()}
            allowed={getLimits(ctx.workspace).emailDigest}
          />
          <section className="bg-card rounded-2xl border p-5 text-sm">
            <h2 className="text-[0.9375rem] font-semibold tracking-tight">What gets tracked</h2>
            <ul className="text-muted-foreground mt-3 space-y-2 leading-relaxed">
              <li>Payments {ctx.workspace.reminderLeadDays} days before they&apos;re due, then daily once late, with MSME interest if you&apos;re registered.</li>
              <li>Deals where everything is live but no invoice exists yet.</li>
              <li>Draft deadlines, approvals waiting 3+ days, and go-lives.</li>
              <li>Exclusivity and usage rights two weeks before they end, and on the day.</li>
              <li>TDS to confirm in Form 168 once the brand&apos;s quarterly return is due.</li>
              <li>GSTR-1, GSTR-3B, advance tax and your return, until you mark them filed or paid.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
