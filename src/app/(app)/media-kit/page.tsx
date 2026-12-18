import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/page-header";
import { BrandMonogram, StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appUrl } from "@/lib/brand";
import { formatDay } from "@/lib/dates";
import type { PlatformId } from "@/lib/labels";
import { CopyButton } from "../affiliates/affiliates-client";
import { ArchiveInquiryButton, BrandToggle, KitDraftProvider, KitPreview, ProfileForm, RateCardEditor, SocialsEditor } from "./media-kit-client";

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
  const base = appUrl();
  const path = `/c/${ws.handle}`;
  const url = `${base}${path}`;
  const canWrite = can(ctx.role, "write");
  const fresh = inquiries.filter((q) => q.status === "NEW").length;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        eyebrow="Media kit"
        title={
          <>
            One link for <em>brands.</em>
          </>
        }
        description="This is the page brands see when you share your link: your numbers, your rates and the brands you've worked with. Anything they send from it lands in Deals."
        actions={
          <>
            <CopyButton text={url} label="Copy link" size="sm" />
            <a href={path} target="_blank" rel="noopener" className={buttonVariants({ size: "sm" })}>
              <ExternalLink /> Open public page
            </a>
          </>
        }
      />
      {!ws.publicEnabled && (
        <p className="bg-due/18 dark:bg-due/16 text-due-ink rounded-[16px] px-4 py-3 text-sm font-semibold">
          Your page is off, so the link shows nothing yet. Turn it on under Profile when it&apos;s ready to share.
        </p>
      )}

      <KitDraftProvider
        initial={{
          publicEnabled: ws.publicEnabled,
          handle: ws.handle,
          name: ws.name,
          niches: ws.niches.join(", "),
          languages: ws.languages.join(", "),
          location: ws.location ?? "",
          avatarUrl: ws.avatarUrl ?? "",
        }}
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          {/* Preview and inquiries come first on a phone; on a desktop they sit on the right. */}
          <aside className="min-w-0 space-y-6 lg:col-start-2 lg:row-start-1">
            <KitPreview
              base={base}
              path={path}
              socials={socials.map((s) => ({ id: s.id, platform: s.platform, followers: s.followers, avgViews: s.avgViews, engagementBps: s.engagementBps }))}
            />
            <Section
              title="Inquiries"
              description="Every one is also an Inbound deal."
              action={fresh > 0 ? <StatusPill tone="brand">{fresh} new</StatusPill> : undefined}
              bodyClassName="p-0 sm:p-0"
            >
              {inquiries.length === 0 ? (
                <p className="text-muted-foreground px-5 pb-6 text-sm sm:px-6">None yet. Put your link in your bio.</p>
              ) : (
                <ul className="divide-y-[1.5px] border-t-[1.5px]">
                  {inquiries.map((q) => (
                    <li key={q.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                      <BrandMonogram name={q.company} className="size-8 rounded-[10px] text-[0.625rem]" />
                      <Link href={q.dealId ? `/deals/${q.dealId}` : "/deals?status=PIPELINE"} className="min-w-0 flex-1 hover:underline hover:underline-offset-2">
                        <div className="truncate text-sm font-bold">{q.company}</div>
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
            <p className="text-muted-foreground px-1 text-xs leading-relaxed">
              Shop links come from{" "}
              <Link href="/affiliates" className="text-foreground font-semibold underline underline-offset-2">
                Affiliates
              </Link>
              : any link marked &ldquo;show on media kit&rdquo; is listed.
            </p>
          </aside>

          <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-1">
            <Section title="Profile" description="Who you are, in one line. Brands read this first.">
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
            <Section title="Audience" description="Follower counts and reach, per platform. Update them every month or so.">
              <SocialsEditor
                items={socials.map((s) => ({ id: s.id, platform: s.platform as PlatformId, handle: s.handle, url: s.url, followers: s.followers, avgViews: s.avgViews, engagementBps: s.engagementBps }))}
              />
            </Section>
            <Section title="Rate card" description="Starting prices. Leave it empty to show &ldquo;rates on request&rdquo;.">
              <RateCardEditor items={rates.map((r) => ({ id: r.id, title: r.title, platform: r.platform as PlatformId | null, price: r.price, note: r.note }))} />
            </Section>
            <Section title="Brands you've worked with" description="Switch on the ones you want listed on your page.">
              {brands.length === 0 ? (
                <p className="text-muted-foreground text-sm">Brands appear here once you add deals.</p>
              ) : (
                <div className="grid gap-x-8 sm:grid-cols-2">
                  {brands.map((b) => (
                    <BrandToggle key={b.id} brandId={b.id} name={b.name} checked={b.showOnMediaKit} />
                  ))}
                </div>
              )}
            </Section>
          </div>
        </div>
      </KitDraftProvider>
    </div>
  );
}
