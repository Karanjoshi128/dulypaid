import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { BrandMonogram, KV, Money, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { stateName } from "@/lib/gst";
import { listDeals } from "@/lib/server/deals";
import { brandStats } from "@/lib/server/brands";
import { DealsTable } from "../../deals/deals-table";
import { BrandActions, ContactsPanel } from "./brand-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ctx = await pageCtx();
  const b = await prisma.brand.findFirst({ where: { id, workspaceId: ctx.workspaceId }, select: { name: true } });
  return { title: b?.name ?? "Brand" };
}

export default async function BrandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await pageCtx();
  const brand = await prisma.brand.findFirst({
    where: { id, workspaceId: ctx.workspaceId },
    include: { contacts: { orderBy: [{ isBilling: "desc" }, { createdAt: "asc" }] } },
  });
  if (!brand) notFound();
  const [deals, [stats]] = await Promise.all([
    listDeals(ctx.workspaceId, ctx.workspace.reminderLeadDays, { brandId: id }),
    brandStats(ctx.workspaceId, { includeArchived: true }).then((all) => all.filter((b) => b.id === id)),
  ]);
  const canWrite = can(ctx.role, "write");

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        back={{ href: "/brands", label: "Brands" }}
        eyebrow={
          <>
            {brand.kind === "AGENCY" ? "Agency" : "Brand"}
            {brand.archivedAt && <span className="text-due-ink">· Archived</span>}
          </>
        }
        title={
          <span className="flex items-center gap-4">
            <BrandMonogram name={brand.name} className="size-12 rounded-xl text-sm" />
            {brand.name}
          </span>
        }
        description={brand.legalName ?? undefined}
        actions={
          canWrite && (
            <>
              <BrandActions
                archived={Boolean(brand.archivedAt)}
                brand={{
                  id: brand.id,
                  name: brand.name,
                  kind: brand.kind,
                  legalName: brand.legalName ?? "",
                  gstin: brand.gstin ?? "",
                  pan: brand.pan ?? "",
                  stateCode: brand.stateCode ?? "",
                  address: brand.address ?? "",
                  city: brand.city ?? "",
                  pincode: brand.pincode ?? "",
                  website: brand.website ?? "",
                  industry: brand.industry ?? "",
                  paymentTermsDays: brand.paymentTermsDays?.toString() ?? "",
                  notes: brand.notes ?? "",
                  showOnMediaKit: brand.showOnMediaKit,
                }}
              />
              <Button render={<Link href={`/deals/new?brand=${brand.id}`} />}>
                <Plus /> New deal
              </Button>
            </>
          )
        }
      />

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-[var(--border)] sm:grid-cols-4">
        {[
          { k: "Deals", v: <span className="figure text-lg">{stats?.deals ?? 0}</span> },
          { k: "Booked", v: <Money paise={stats?.booked ?? 0} className="text-lg" /> },
          { k: "Owes you", v: <Money paise={stats?.outstanding ?? 0} className="text-lg" /> },
          {
            k: "Pays in",
            v: <span className="figure text-lg">{stats?.avgDaysToPay != null ? `${stats.avgDaysToPay} days` : "-"}</span>,
          },
        ].map((t) => (
          <div key={t.k} className="bg-card p-4">
            <div className="label-caps">{t.k}</div>
            <div className="mt-2 font-medium">{t.v}</div>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="min-w-0 space-y-3">
          <h2 className="text-[0.9375rem] font-semibold tracking-tight">Deals</h2>
          {deals.length === 0 ? (
            <p className="text-muted-foreground bg-card rounded-2xl border px-5 py-8 text-sm">No deals with {brand.name} yet.</p>
          ) : (
            <DealsTable rows={deals} />
          )}
        </div>
        <aside className="min-w-0 space-y-6">
          <section className="bg-card rounded-2xl border p-5">
            <h2 className="text-[0.9375rem] font-semibold tracking-tight">Billing details</h2>
            <dl className="mt-2 divide-y">
              <KV k="State" v={stateName(brand.stateCode) ?? <StatusPill tone="due">Missing</StatusPill>} />
              <KV k="GSTIN" v={brand.gstin ? <span className="figure text-xs">{brand.gstin}</span> : "-"} />
              {brand.pan && <KV k="PAN" v={<span className="figure text-xs">{brand.pan}</span>} />}
              {(brand.address || brand.city) && (
                <KV k="Address" v={<span className="whitespace-pre-line">{[brand.address, [brand.city, brand.pincode].filter(Boolean).join(" ")].filter(Boolean).join("\n")}</span>} />
              )}
              {brand.paymentTermsDays != null && <KV k="Terms" v={`${brand.paymentTermsDays} days`} />}
              {brand.industry && <KV k="Industry" v={brand.industry} />}
              {brand.website && (
                <KV
                  k="Website"
                  v={
                    <a href={brand.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                      {new URL(brand.website).hostname} <ExternalLink className="size-3" />
                    </a>
                  }
                />
              )}
            </dl>
            {brand.notes && <p className="text-muted-foreground mt-3 border-t pt-3 text-sm whitespace-pre-wrap">{brand.notes}</p>}
          </section>
          <ContactsPanel
            brandId={brand.id}
            canWrite={canWrite}
            contacts={brand.contacts.map((c) => ({
              id: c.id,
              name: c.name,
              email: c.email ?? "",
              phone: c.phone ?? "",
              role: c.role ?? "",
              isBilling: c.isBilling,
            }))}
          />
        </aside>
      </div>
    </div>
  );
}
