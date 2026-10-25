import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { StatusPill } from "@/components/bits";
import { getAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { features, platformAdmins } from "@/lib/env";
import { formatDay, instantToISO } from "@/lib/dates";
import { PRICES, planState } from "@/lib/plans";
import { formatINR } from "@/lib/money";
import { CompSelect } from "./comp-button";

export const dynamic = "force-dynamic";

async function isAdmin(): Promise<boolean> {
  // Admins need not own a workspace, so check the email, not the workspace context.
  const { email } = await getAuth();
  return !!email && platformAdmins().includes(email);
}

export async function generateMetadata(): Promise<Metadata> {
  // Non-admins get a plain 404, so the title must not reveal the page either.
  return { title: (await isAdmin()) ? "Platform admin" : "Not found", robots: { index: false } };
}

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 864e5);
}

export default async function AdminPage() {
  if (!(await isAdmin())) notFound();

  const weekAgo = daysAgo(7);
  const now = daysAgo(0);
  const [users, newUsers, activeUsers, workspaces] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gt: weekAgo } } }),
    prisma.user.count({ where: { lastSeenAt: { gt: weekAgo } } }),
    prisma.workspace.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        memberships: { where: { role: "OWNER" }, include: { user: { select: { email: true, lastSeenAt: true } } }, take: 1 },
        _count: { select: { deals: true, invoices: true, memberships: true } },
      },
    }),
  ]);
  const billing = features.billing();
  const states = workspaces.map((w) => ({ w, s: planState(w, billing) }));
  const paying = states.filter((x) => x.s.plan === "PRO" && x.s.reason === "subscription");
  const mrr = paying.reduce((sum, x) => sum + (x.w.razorpayPlanId === process.env.RAZORPAY_PLAN_YEARLY ? Math.round(PRICES.yearly / 12) : PRICES.monthly), 0);

  return (
    <div className="bg-background min-h-dvh">
      <header className="flex items-center justify-between border-b px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <Logo size={24} />
          <span className="label-caps">Platform admin</span>
        </div>
        <Link href="/dashboard" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> Back to app
        </Link>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
        <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-[var(--border)] lg:grid-cols-5">
          {[
            { k: "Users", v: users.toLocaleString("en-IN") },
            { k: "New this week", v: newUsers.toLocaleString("en-IN") },
            { k: "Active this week", v: activeUsers.toLocaleString("en-IN") },
            { k: "Workspaces", v: workspaces.length.toLocaleString("en-IN") },
            { k: "MRR (est.)", v: billing ? formatINR(mrr) : "Billing off" },
          ].map((t) => (
            // Five tiles in two columns: the last one spans the row instead of leaving a grey hole.
            <div key={t.k} className="bg-card p-4 last:max-lg:col-span-2">
              <div className="label-caps">{t.k}</div>
              <div className="figure mt-2 text-xl font-medium">{t.v}</div>
            </div>
          ))}
        </section>

        <div className="bg-card overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[56rem] text-sm">
            <thead>
              <tr className="border-b">
                {["Workspace", "Owner", "Created", "Last seen", "Deals", "Invoices", "Team", "Plan", ""].map((h) => (
                  <th key={h} className="label-caps h-10 px-3 text-left font-medium first:pl-5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {states.map(({ w, s }) => {
                const owner = w.memberships[0]?.user;
                return (
                  <tr key={w.id} className="border-b last:border-0">
                    <td className="py-3 pr-3 pl-5">
                      <div className="font-medium">{w.name}</div>
                      <a href={`/c/${w.handle}`} target="_blank" rel="noopener" className="text-muted-foreground text-xs hover:underline">
                        /c/{w.handle}
                      </a>
                    </td>
                    <td className="px-3 text-xs">{owner?.email ?? "-"}</td>
                    <td className="figure px-3 text-xs">{formatDay(instantToISO(w.createdAt))}</td>
                    <td className="figure px-3 text-xs">{owner?.lastSeenAt ? formatDay(instantToISO(owner.lastSeenAt)) : "-"}</td>
                    <td className="figure px-3">{w._count.deals}</td>
                    <td className="figure px-3">{w._count.invoices}</td>
                    <td className="figure px-3">{w._count.memberships}</td>
                    <td className="px-3">
                      <StatusPill tone={s.plan === "PRO" ? "paid" : "muted"}>
                        {s.reason === "early_access" ? "Early access" : s.reason === "comp" ? "Comp" : s.plan === "PRO" ? "Pro" : s.reason === "lapsed" ? "Lapsed" : "Free"}
                      </StatusPill>
                    </td>
                    <td className="py-2 pr-5 pl-3">
                      <CompSelect workspaceId={w.id} comped={Boolean(w.compUntil && w.compUntil > now)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
