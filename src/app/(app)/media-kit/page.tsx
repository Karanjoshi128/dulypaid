import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/page-header";
import { StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appUrl } from "@/lib/brand";
import { formatDay } from "@/lib/dates";
import type { PlatformId } from "@/lib/labels";
import { CopyButton } from "../affiliates/affiliates-client";
import { ArchiveInquiryButton, BrandToggle, ProfileForm, RateCardEditor, SocialsEditor } from "./media-kit-client";

export const metadata: Metadata = { title: "Media kit" };
export const dynamic = "force-dynamic";

export default async function MediaKitPage() {
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const [socials, rates, brands, inquiries] = await Promise.all([
    prisma.socialProfile.findMany({ where: { workspaceId: ws.id }, orderBy: { sortOrder: "asc" } }),
    prisma.rateCardItem.findMany({ where: { workspaceId: ws.id }, orderBy: { sortOrder: "asc" } }),
    prisma.brand.findMany({ where: { workspaceId: ws.id, archivedAt: null, kind: "BRAND" }, select: { id: true, name: true, showOnMediaKit: true }, orderBy: { name: "asc" } }),
    prisma.inquiry.findMany({ where: { workspaceId: ws.id, status: { not: "ARCHIVED" } }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const url = `${appUrl()}/c/${ws.handle}`;
  const canWrite = can(ctx.role, "write");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        eyebrow="Media kit"
        title={
          <>
            One link for <em>brands.</em>
          </>
        }
        description="Your stats, rates, past collaborations and favourite links on a public page, with an inquiry form that lands in Deals."
        actions={
          <>
            <CopyButton text={url} label="Copy link" />
            <Button render={<a href={`/c/${ws.handle}`} target="_blank" rel="noopener" />} variant="outline" size="sm">
              <ExternalLink /> View page
            </Button>
          </>
        }
      />
      {!ws.publicEnabled && (
        <p className="bg-due/10 text-due-ink rounded-xl px-4 py-3 text-sm">Your page is off. Turn it on below when it&apos;s ready to share.</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="min-w-0 space-y-6">
          <Section title="Profile">
            {canWrite ? (
              <ProfileForm
                initial={{
                  publicEnabled: ws.publicEnabled,
                  handle: ws.handle,
                  name: ws.name,
                  bio: ws.bio ?? "",
                  niches: ws.niches,
                  languages: ws.languages,
                  location: ws.location ?? "",
                  contactEmail: ws.contactEmail ?? "",
                  avatarUrl: ws.avatarUrl ?? "",
                }}
              />
            ) : (
              <p className="text-muted-foreground text-sm">Only owners and managers can edit the media kit.</p>
            )}
          </Section>
          <Section title="Audience" description="Follower counts and reach, per platform.">
            <SocialsEditor
              items={socials.map((s) => ({ id: s.id, platform: s.platform as PlatformId, handle: s.handle, url: s.url, followers: s.followers, avgViews: s.avgViews, engagementBps: s.engagementBps }))}
            />
          </Section>
          <Section title="Rate card" description="Starting prices. Leave it empty to show &ldquo;rates on request&rdquo;.">
            <RateCardEditor items={rates.map((r) => ({ id: r.id, title: r.title, platform: r.platform as PlatformId | null, price: r.price, note: r.note }))} />
          </Section>
        </div>
        <aside className="min-w-0 space-y-6">
          <Section title="Inquiries" description="Every one is also an Inbound deal." bodyClassName="p-0 sm:p-0">
            {inquiries.length === 0 ? (
              <p className="text-muted-foreground px-5 pb-6 text-sm sm:px-6">None yet. Put your link in your bio.</p>
            ) : (
              <ul className="divide-y border-t">
                {inquiries.map((q) => (
                  <li key={q.id} className="flex items-start gap-2 px-5 py-3">
                    <Link href={q.dealId ? `/deals/${q.dealId}` : "/deals?status=PIPELINE"} className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{q.company}</div>
                      <div className="text-muted-foreground truncate text-xs">
                        {q.name} · {formatDay(q.createdAt.toISOString().slice(0, 10))}
                        {q.budget ? ` · ${q.budget}` : ""}
                      </div>
                    </Link>
                    {q.status === "NEW" && <StatusPill tone="brand">New</StatusPill>}
                    {canWrite && <ArchiveInquiryButton id={q.id} />}
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Brands I've worked with" description="Shown as a list of names on your page.">
            {brands.length === 0 ? (
              <p className="text-muted-foreground text-sm">Brands appear here once you add deals.</p>
            ) : (
              <div className="divide-y">
                {brands.map((b) => (
                  <BrandToggle key={b.id} brandId={b.id} name={b.name} checked={b.showOnMediaKit} />
                ))}
              </div>
            )}
          </Section>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Shop links come from <Link href="/affiliates" className="text-foreground underline underline-offset-2">Affiliates</Link>: any link marked &ldquo;show on media kit&rdquo; is listed.
          </p>
        </aside>
      </div>
    </div>
  );
}
