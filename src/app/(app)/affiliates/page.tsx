import type { Metadata } from "next";
import { ExternalLink, Link2 } from "lucide-react";
import { EmptyState, PageHeader, Section } from "@/components/page-header";
import { FilterTabs } from "@/components/list-toolbar";
import { Money, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appUrl } from "@/lib/brand";
import { addDays, currentFY, dateToISO, formatDay, formatMonth, fyRange, isoToDate, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { EARNING_STATUS_LABEL, NETWORK_LABEL } from "@/lib/labels";
import { getLimits } from "@/lib/server/plan";
import { CopyButton, EarningButton, LinkMenu, NewLinkButton, ProgramButton, Sparkline } from "./affiliates-client";

export const metadata: Metadata = { title: "Affiliates" };
export const dynamic = "force-dynamic";

const TABS = [
  { value: "links", label: "Links" },
  { value: "earnings", label: "Earnings" },
  { value: "programs", label: "Programs" },
];

export default async function AffiliatesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: rawTab } = await searchParams;
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const tab = TABS.some((t) => t.value === rawTab) ? rawTab! : "links";
  const canWrite = can(ctx.role, "write");
  const today = todayISO();
  const from = addDays(today, -13);
  const base = appUrl();
  const fy = currentFY();
  const range = fyRange(fy);

  const [programs, links, earnings] = await Promise.all([
    prisma.affiliateProgram.findMany({ where: { workspaceId: ws.id, archivedAt: null }, orderBy: { createdAt: "asc" } }),
    prisma.affiliateLink.findMany({
      where: { workspaceId: ws.id, archivedAt: null },
      include: { program: { select: { name: true } }, days: { where: { day: { gte: isoToDate(from) } } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.affiliateEarning.findMany({
      where: { workspaceId: ws.id },
      include: { program: { select: { name: true } } },
      orderBy: [{ month: "desc" }, { createdAt: "desc" }],
      take: 120,
    }),
  ]);
  const programOptions = programs.map((p) => ({ id: p.id, name: p.name }));
  const inFy = earnings.filter((e) => dateToISO(e.month) >= range.start && dateToISO(e.month) <= range.end);
  const sum = (s: string[]) => inFy.filter((e) => s.includes(e.status)).reduce((a, e) => a + e.amount, 0);
  const clicks14 = links.reduce((s, l) => s + l.days.reduce((x, d) => x + d.clicks, 0), 0);
  const limit = getLimits(ws).affiliateLinks;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow="Affiliates"
        title={
          <>
            Links that <em>earn.</em>
          </>
        }
        description={`Tracked short links for every affiliate URL, and a log of what each program pays. ${clicks14.toLocaleString("en-IN")} clicks in the last 14 days.`}
        actions={canWrite && <NewLinkButton programs={programOptions} base={base} />}
      />

      <section className="grid grid-cols-2 gap-[1.5px] overflow-hidden rounded-[22px] border-[1.5px] bg-[var(--border)] lg:grid-cols-4">
        {[
          { k: "Paid this FY", v: sum(["PAID"]), tone: "pos" as const },
          { k: "Approved", v: sum(["APPROVED"]) },
          { k: "Pending", v: sum(["PENDING"]) },
          { k: "Clicks · 14 days", raw: clicks14.toLocaleString("en-IN") },
        ].map((t) => (
          <div key={t.k} className="bg-card p-4 sm:p-5">
            <div className="label-caps">{t.k}</div>
            {"raw" in t ? (
              <div className="figure font-display mt-2 text-2xl font-semibold">{t.raw}</div>
            ) : (
              <Money paise={t.v} tone={t.v ? t.tone : undefined} className="font-display mt-2 block text-2xl font-semibold" />
            )}
          </div>
        ))}
      </section>

      <FilterTabs basePath="/affiliates" param="tab" current={tab} defaultValue="links" tabs={TABS} />

      {tab === "links" &&
        (links.length === 0 ? (
          <EmptyState
            icon={Link2}
            title="No tracked links yet."
            body="Paste an Amazon, EarnKaro or Wishlink URL and get a short link that counts every click. Your favourites can show on your media kit."
            action={canWrite && <NewLinkButton programs={programOptions} base={base} />}
          />
        ) : (
          <div className="space-y-2">
            <ul className="bg-card divide-y-[1.5px] overflow-hidden rounded-[22px] border-[1.5px]">
              {links.map((l) => {
                const series = Array.from({ length: 14 }, (_, i) => {
                  const day = addDays(from, i);
                  return l.days.find((d) => dateToISO(d.day) === day)?.clicks ?? 0;
                });
                const short = `${base}/l/${l.slug}`;
                let host = "";
                try {
                  host = new URL(l.url).hostname.replace(/^www\./, "");
                } catch {
                  host = l.url;
                }
                return (
                  <li key={l.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-4 sm:px-5">
                    <div className="min-w-0 flex-1 basis-56">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold">{l.title}</span>
                        {l.couponCode && <StatusPill tone="brand">{l.couponCode}</StatusPill>}
                      </div>
                      <div className="text-muted-foreground mt-0.5 flex min-w-0 items-center gap-1.5 text-xs">
                        <span className="figure truncate">{short.replace(/^https?:\/\//, "")}</span>
                        <span>→</span>
                        <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-foreground inline-flex shrink-0 items-center gap-0.5 underline-offset-2 hover:underline">
                          {host} <ExternalLink className="size-3" />
                        </a>
                      </div>
                      {l.program && <div className="text-muted-foreground text-xs">{l.program.name}</div>}
                    </div>
                    <div className="flex w-full items-center gap-3 sm:w-auto sm:gap-4">
                      <Sparkline values={series} className="h-7 min-w-0 flex-1 sm:w-28 sm:flex-none" />
                      <div className="w-14 shrink-0 text-right sm:w-16">
                        <div className="figure text-sm font-medium">{l.clicks.toLocaleString("en-IN")}</div>
                        <div className="text-muted-foreground text-[0.6875rem]">all time</div>
                      </div>
                      <CopyButton text={short} />
                      {canWrite && (
                        <LinkMenu
                          base={base}
                          programs={programOptions}
                          value={{
                            id: l.id,
                            title: l.title,
                            url: l.url,
                            slug: l.slug,
                            couponCode: l.couponCode ?? "",
                            programId: l.programId ?? "",
                            showOnPage: l.showOnPage,
                          }}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {Number.isFinite(limit) && (
              <p className="text-muted-foreground text-xs">
                {links.length} of {limit} links on the Free plan.
              </p>
            )}
          </div>
        ))}

      {tab === "earnings" && (
        <Section
          title="Earnings log"
          description="Commission by program and month. Approved and paid entries count as income in Reports."
          action={
            canWrite && (
              <EarningButton
                programs={programOptions}
                label="Log month"
                variant="default"
                initial={{ programId: programOptions[0]?.id ?? "", month: today.slice(0, 7), amount: null, orders: "", clicks: "", status: "PENDING", paidOn: null }}
              />
            )
          }
          bodyClassName="p-0 sm:p-0"
        >
          {programs.length === 0 ? (
            <p className="text-muted-foreground px-5 pb-6 text-sm sm:px-6">Add a program first (Programs tab).</p>
          ) : earnings.length === 0 ? (
            <p className="text-muted-foreground px-5 pb-6 text-sm sm:px-6">Nothing logged yet.</p>
          ) : (
            <ul className="divide-y border-t">
              {earnings.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 sm:flex-nowrap sm:px-6">
                  {/* Phones: month over program, amount beside; status and Edit drop to a second line. */}
                  <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                    <div className="figure text-muted-foreground text-xs sm:text-foreground sm:w-20 sm:shrink-0">{formatMonth(dateToISO(e.month))}</div>
                    <div className="truncate text-sm font-medium sm:flex-1">{e.program.name}</div>
                  </div>
                  <span className="text-muted-foreground figure hidden text-xs sm:inline">{e.orders != null ? `${e.orders} orders` : ""}</span>
                  <Money paise={e.amount} className="text-sm" />
                  <div className="flex w-full items-center justify-between gap-4 sm:w-auto">
                    <StatusPill tone={e.status === "PAID" ? "paid" : e.status === "APPROVED" ? "sent" : e.status === "REJECTED" ? "muted" : "due"}>
                      {EARNING_STATUS_LABEL[e.status]}
                      {e.paidOn ? ` ${formatDay(e.paidOn).replace(/ \d{4}$/, "")}` : ""}
                    </StatusPill>
                    {canWrite && (
                      <EarningButton
                        programs={programOptions}
                        label="Edit"
                        variant="ghost"
                        initial={{
                          id: e.id,
                          programId: e.programId,
                          month: dateToISO(e.month).slice(0, 7),
                          amount: e.amount,
                          orders: e.orders?.toString() ?? "",
                          clicks: e.clicks?.toString() ?? "",
                          status: e.status,
                          paidOn: dateToISO(e.paidOn),
                        }}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {tab === "programs" && (
        <div className="space-y-3">
          {canWrite && (
            <div className="flex justify-end">
              <ProgramButton label="Add program" variant="default" />
            </div>
          )}
          {programs.length === 0 ? (
            <EmptyState icon={Link2} title="No programs yet." body="Add Amazon Associates, EarnKaro, Wishlink or a brand's own program to group links and log payouts." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {programs.map((p) => {
                const fySum = inFy.filter((e) => e.programId === p.id && e.status !== "REJECTED").reduce((s, e) => s + e.amount, 0);
                const unpaid = earnings.filter((e) => e.programId === p.id && (e.status === "APPROVED" || e.status === "PENDING")).reduce((s, e) => s + e.amount, 0);
                return (
                  <div key={p.id} className="bg-card min-w-0 rounded-[22px] border-[1.5px] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-display truncate text-lg font-semibold">{p.name}</div>
                        <div className="text-muted-foreground text-xs">{NETWORK_LABEL[p.network]}</div>
                      </div>
                      {canWrite && (
                        <ProgramButton
                          label="Edit"
                          variant="ghost"
                          initial={{
                            id: p.id,
                            name: p.name,
                            network: p.network,
                            commission: p.commission ?? "",
                            cookieDays: p.cookieDays?.toString() ?? "",
                            payoutThreshold: p.payoutThreshold,
                            payoutNote: p.payoutNote ?? "",
                            dashboardUrl: p.dashboardUrl ?? "",
                            notes: p.notes ?? "",
                          }}
                        />
                      )}
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 border-t-[1.5px] border-dashed pt-4 text-sm">
                      <div>
                        <dt className="label-caps">This FY</dt>
                        <dd>
                          <Money paise={fySum} />
                        </dd>
                      </div>
                      <div>
                        <dt className="label-caps">Not paid yet</dt>
                        <dd>
                          <Money paise={unpaid} />
                          {p.payoutThreshold ? (
                            <span className="text-muted-foreground block text-[0.6875rem]">
                              {unpaid >= p.payoutThreshold ? "over the payout threshold" : `${formatINR(p.payoutThreshold - unpaid)} to threshold`}
                            </span>
                          ) : null}
                        </dd>
                      </div>
                      {p.commission && (
                        <div className="col-span-2">
                          <dt className="label-caps">Commission</dt>
                          <dd>{p.commission}{p.cookieDays ? ` · ${p.cookieDays}-day cookie` : ""}</dd>
                        </div>
                      )}
                    </dl>
                    {p.dashboardUrl && (
                      <a href={p.dashboardUrl} target="_blank" rel="noopener noreferrer" className="text-foreground mt-3 inline-flex items-center gap-1 text-xs font-medium hover:underline">
                        Open dashboard <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
