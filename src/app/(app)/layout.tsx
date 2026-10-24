import { AppSidebar } from "@/components/shell/app-sidebar";
import { AppTopbar } from "@/components/shell/app-topbar";
import type { ShellData } from "@/components/shell/types";
import { TooltipProvider } from "@/components/ui/tooltip";
import { can, pageCtx, ROLE_LABEL } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateToISO, diffDays, todayISO } from "@/lib/dates";
import { maybeSyncNotifications, unreadCount } from "@/lib/server/notifications";
import { getPlan, planLabel } from "@/lib/server/plan";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await pageCtx();
  await maybeSyncNotifications(ctx.workspace);

  const today = todayISO();
  const [unread, unpaid] = await Promise.all([
    unreadCount(ctx.workspaceId),
    prisma.invoice.findMany({
      where: { workspaceId: ctx.workspaceId, status: { in: ["ISSUED", "SENT"] }, paidAt: null, dueOn: { not: null } },
      select: { id: true, dueOn: true, total: true, settled: true, tdsExpected: true, brand: { select: { name: true } } },
      orderBy: { dueOn: "asc" },
      take: 50,
    }),
  ]);
  const overdue = unpaid.filter((i) => dateToISO(i.dueOn)! < today).length;
  const upcoming = unpaid.find((i) => dateToISO(i.dueOn)! >= today);

  const shell: ShellData = {
    user: { name: ctx.user.name, email: ctx.email },
    workspace: { id: ctx.workspace.id, name: ctx.workspace.name, handle: ctx.workspace.handle },
    workspaces: ctx.workspaces,
    roleLabel: ROLE_LABEL[ctx.role],
    canWrite: can(ctx.role, "write"),
    unread,
    overdue,
    isPlatformAdmin: ctx.isPlatformAdmin,
    planLabel: planLabel(getPlan(ctx.workspace)),
    nextPayment: upcoming
      ? {
          brand: upcoming.brand.name,
          // What should land in the bank: outstanding minus the TDS share still to be deducted.
          amount: Math.max(0, upcoming.total - upcoming.settled - (upcoming.settled === 0 ? upcoming.tdsExpected : 0)),
          dueOn: dateToISO(upcoming.dueOn)!,
          daysLeft: diffDays(dateToISO(upcoming.dueOn)!, today),
          href: `/invoices/${upcoming.id}`,
        }
      : null,
  };

  return (
    <TooltipProvider delay={300}>
      <div className="bg-canvas min-h-dvh shell:flex">
        <AppSidebar shell={shell} />
        <div className="min-w-0 flex-1 shell:py-2 shell:pr-2">
          <div
            id="app-panel"
            className="bg-background flex min-h-dvh flex-col shell:h-[calc(100dvh-1rem)] shell:min-h-0 shell:overflow-y-auto shell:rounded-2xl shell:shadow-[0_0_0_1px_var(--border),0_1px_3px_0_rgb(40_30_10/0.04),0_12px_32px_-12px_rgb(40_30_10/0.1)]"
          >
            <AppTopbar shell={shell} />
            <main className="flex-1 px-4 pt-7 pb-20 sm:px-6 shell:px-10 shell:pt-10">{children}</main>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
