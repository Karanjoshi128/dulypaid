import { AppTopbar, SectionTabs } from "@/components/shell/app-topbar";
import { TabBar } from "@/components/shell/tab-bar";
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
      <div className="bg-background flex min-h-dvh flex-col">
        <AppTopbar shell={shell} />
        <main className="mx-auto w-full max-w-[84rem] flex-1 px-4 pt-5 pb-32 sm:px-6 desk:px-8 desk:pt-6 desk:pb-20">
          <SectionTabs />
          {children}
        </main>
        <TabBar shell={shell} />
      </div>
    </TooltipProvider>
  );
}
