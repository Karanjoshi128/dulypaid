import type { Metadata } from "next";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { ListToolbar } from "@/components/list-toolbar";
import { BrandMonogram, Money, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { stateName } from "@/lib/gst";
import { formatDay } from "@/lib/dates";
import { brandStats } from "@/lib/server/brands";
import { describePayer, payerHistory } from "@/lib/server/payer-history";
import { cn } from "@/lib/utils";
import { AddBrandButton } from "./brand-form";

export const metadata: Metadata = { title: "Brands" };
export const dynamic = "force-dynamic";

export default async function BrandsPage({ searchParams }: { searchParams: Promise<{ q?: string; new?: string }> }) {
  const sp = await searchParams;
  const ctx = await pageCtx();
  const [brands, history] = await Promise.all([brandStats(ctx.workspaceId, { q: sp.q }), payerHistory(ctx.workspaceId)]);
  const canWrite = can(ctx.role, "write");
  // Slowest payer, judged only on brands with enough paid invoices to be a pattern.
  const slowest = brands
    .map((b) => ({ name: b.name, h: history.get(b.id) }))
    .filter((b) => b.h && !b.h.lowSample)
    .sort((a, b) => b.h!.medianDays - a.h!.medianDays)[0];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow="Brands and agencies"
        title={
          <>
            Who you <em>work with.</em>
          </>
        }
        description={
          slowest
            ? `${brands.length} brand${brands.length === 1 ? "" : "s"}. ${slowest.name} takes the longest to pay: usually ${slowest.h!.medianDays} days after the invoice.`
            : "Billing details, contacts and how fast each brand actually pays."
        }
        actions={canWrite && <AddBrandButton autoOpen={sp.new === "1"} />}
      />
      <ListToolbar placeholder="Search brands" />

      {brands.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={sp.q ? "No brands match that." : "No brands yet."}
          body="Brands are added automatically when you create a deal. Add one here to save its GSTIN and billing address first."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {brands.map((b) => {
            const h = history.get(b.id);
            const payer = h ? describePayer(h) : null;
            return (
              <Link
                key={b.id}
                href={`/brands/${b.id}`}
                className="bg-card hover:border-foreground/20 group min-w-0 rounded-2xl border p-5 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <BrandMonogram name={b.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{b.name}</div>
                    <div className="text-muted-foreground truncate text-xs">
                      {b.kind === "AGENCY" ? "Agency" : "Brand"}
                      {b.stateCode ? ` · ${stateName(b.stateCode)}` : ""}
                      {b.lastDealOn ? ` · last deal ${formatDay(b.lastDealOn)}` : ""}
                    </div>
                  </div>
                  {b.outstanding > 0 && <StatusPill tone="due">Owes you</StatusPill>}
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-2 border-t pt-4">
                  <div>
                    <dt className="label-caps">Booked</dt>
                    <dd>
                      <Money paise={b.booked} className="text-sm" />
                    </dd>
                  </div>
                  <div>
                    <dt className="label-caps">Owed</dt>
                    <dd>
                      <Money paise={b.outstanding} className={cn("text-sm", b.outstanding === 0 && "text-muted-foreground")} />
                    </dd>
                  </div>
                  <div>
                    <dt className="label-caps">Pays in</dt>
                    <dd className={cn("figure text-sm", !h && "text-muted-foreground")}>{h ? `${h.medianDays} days` : "-"}</dd>
                  </div>
                </dl>
                {h && payer && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5" title={`${payer.headline}. ${payer.basis}.`}>
                    <StatusPill tone={h.withDue > 0 && h.onTime === h.withDue ? "paid" : h.withDue > 0 && h.onTime * 2 < h.withDue ? "late" : "muted"}>
                      {payer.onTime ?? `${h.invoices} paid`}
                    </StatusPill>
                    <span className="text-muted-foreground text-xs font-medium">
                      {h.lowSample ? `based on ${h.invoices} invoice${h.invoices === 1 ? "" : "s"}` : `median of ${h.invoices} invoices`}
                    </span>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
