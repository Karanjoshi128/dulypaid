import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { APP_NAME } from "@/lib/brand";
import { formatINR } from "@/lib/money";
import { PLATFORM_LABEL, type PlatformId } from "@/lib/labels";
import { PlatformIcon } from "@/components/platform-icons";
import { BrandMonogram } from "@/components/bits";
import { LogoMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { InquiryForm } from "./inquiry-form";

export const revalidate = 300;

const loadKit = cache(async (handle: string) => {
  const ws = await prisma.workspace.findUnique({
    where: { handle: handle.toLowerCase() },
    include: {
      socials: { orderBy: { sortOrder: "asc" } },
      rateCard: { orderBy: { sortOrder: "asc" } },
      brands: { where: { showOnMediaKit: true, archivedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } },
      links: {
        where: { showOnPage: true, archivedAt: null },
        select: { id: true, title: true, slug: true, couponCode: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });
  return ws && ws.publicEnabled ? ws : null;
});

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const { handle } = await params;
  const ws = await loadKit(handle);
  if (!ws) return { title: "Not found", robots: { index: false } };
  const reach = ws.socials.reduce((s, x) => s + (x.followers ?? 0), 0);
  const description =
    ws.bio?.slice(0, 160) ??
    `${ws.name}${ws.niches.length ? `, ${ws.niches.join(", ")} creator` : ""}${reach ? ` with ${compact.format(reach)} followers` : ""}. Rates, past brands and how to collaborate.`;
  return {
    title: `${ws.name} · Media kit`,
    description,
    alternates: { canonical: `/c/${ws.handle}` },
    openGraph: { title: `${ws.name} · Media kit`, description, type: "profile" },
  };
}

export default async function MediaKitPublicPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const ws = await loadKit(handle);
  if (!ws) notFound();
  const reach = ws.socials.reduce((s, x) => s + (x.followers ?? 0), 0);
  const first = ws.name.split(" ")[0];

  return (
    <div className="bg-background min-h-dvh">
      <div aria-hidden className="bg-ruled pointer-events-none fixed inset-0 opacity-70 mask-[linear-gradient(to_bottom,black,transparent_60%)]" />
      <header className="relative mx-auto flex max-w-3xl items-center justify-between px-5 pt-5">
        <span className="label-caps">Media kit</span>
        <ThemeToggle />
      </header>

      <main className="relative mx-auto max-w-3xl px-5 pt-8 pb-16 sm:pt-12">
        {/* Who */}
        <section className="flex flex-col gap-6 sm:flex-row sm:items-end">
          {ws.avatarUrl ? (
            // A user-supplied URL on any host, so a plain <img>.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ws.avatarUrl}
              alt={ws.name}
              referrerPolicy="no-referrer"
              className="size-24 shrink-0 rounded-3xl object-cover shadow-[0_0_0_1px_var(--border),0_12px_30px_-12px_rgb(40_30_10/0.35)] sm:size-28"
            />
          ) : (
            <BrandMonogram name={ws.name} className="size-24 rounded-3xl text-2xl sm:size-28" />
          )}
          <div className="min-w-0">
            <h1 className="headline text-5xl sm:text-6xl">{ws.name}</h1>
            <div className="text-muted-foreground mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {ws.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" /> {ws.location}
                </span>
              )}
              {ws.languages.length > 0 && <span>{ws.languages.join(" · ")}</span>}
              {reach > 0 && <span className="figure">{compact.format(reach)} total followers</span>}
            </div>
          </div>
        </section>
        {ws.niches.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-1.5">
            {ws.niches.map((n) => (
              <span key={n} className="bg-card rounded-full px-3 py-1 text-xs font-medium shadow-[0_0_0_1px_var(--border)]">
                {n}
              </span>
            ))}
          </div>
        )}
        {ws.bio && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-pretty">{ws.bio}</p>}

        {/* Audience */}
        {ws.socials.length > 0 && (
          <section className="mt-12">
            <h2 className="label-caps mb-3">Audience</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {ws.socials.map((s) => {
                const card = (
                  <div className="bg-card hover:border-foreground/20 h-full rounded-2xl border p-5 transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <PlatformIcon platform={s.platform} brand className="size-4" />
                        {PLATFORM_LABEL[s.platform as PlatformId]}
                      </span>
                      <span className="text-muted-foreground truncate pl-3 text-xs">@{s.handle}</span>
                    </div>
                    <div className="mt-4 text-4xl font-semibold tracking-tight">{s.followers != null ? compact.format(s.followers) : "-"}</div>
                    <div className="text-muted-foreground text-xs">followers</div>
                    {(s.avgViews != null || s.engagementBps != null) && (
                      <div className="mt-4 flex gap-6 border-t pt-3 text-sm">
                        {s.avgViews != null && (
                          <div>
                            <div className="figure font-medium">{compact.format(s.avgViews)}</div>
                            <div className="text-muted-foreground text-xs">avg. views</div>
                          </div>
                        )}
                        {s.engagementBps != null && (
                          <div>
                            <div className="figure font-medium">{(s.engagementBps / 100).toFixed(1)}%</div>
                            <div className="text-muted-foreground text-xs">engagement</div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
                return s.url ? (
                  <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer me" className="block">
                    {card}
                  </a>
                ) : (
                  <div key={s.id}>{card}</div>
                );
              })}
            </div>
            <p className="text-muted-foreground mt-2 text-xs">Updated {ws.socials.map((s) => s.updatedAt).sort((a, b) => b.getTime() - a.getTime())[0].toLocaleDateString("en-IN", { month: "short", year: "numeric" })}.</p>
          </section>
        )}

        {/* Rates */}
        <section className="mt-12">
          <h2 className="label-caps mb-3">Rates</h2>
          {ws.rateCard.length === 0 ? (
            <p className="text-muted-foreground bg-card rounded-2xl border px-5 py-4 text-sm">Rates on request. Send an inquiry below.</p>
          ) : (
            <div className="bg-card margin-rule overflow-hidden rounded-2xl border">
              <ul className="divide-y">
                {ws.rateCard.map((r) => (
                  <li key={r.id} className="flex items-center gap-4 py-4 pr-5 pl-10">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-medium">
                        {r.platform && <PlatformIcon platform={r.platform} className="text-muted-foreground size-3.5" />}
                        {r.title}
                      </div>
                      {r.note && <div className="text-muted-foreground text-xs">{r.note}</div>}
                    </div>
                    <div className="text-right">
                      {r.price > 0 ? (
                        <>
                          <span className="text-muted-foreground text-xs">from </span>
                          <span className="figure font-medium">{formatINR(r.price)}</span>
                        </>
                      ) : (
                        <span className="text-muted-foreground text-sm">On request</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground border-t py-2.5 pr-5 pl-10 text-xs">Excluding GST. Final pricing depends on usage rights and exclusivity.</p>
            </div>
          )}
        </section>

        {/* Brands */}
        {ws.brands.length > 0 && (
          <section className="mt-12">
            <h2 className="label-caps mb-3">Brands {first} has worked with</h2>
            <ul className="flex flex-wrap gap-2">
              {ws.brands.map((b) => (
                <li key={b.id} className="bg-card flex items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-sm shadow-[0_0_0_1px_var(--border)]">
                  <BrandMonogram name={b.name} className="size-7 rounded-full text-[0.5625rem]" />
                  {b.name}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Links */}
        {ws.links.length > 0 && (
          <section className="mt-12">
            <h2 className="label-caps mb-3">Shop my favourites</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {ws.links.map((l) => (
                <li key={l.id}>
                  <a
                    href={`/l/${l.slug}`}
                    rel="nofollow sponsored"
                    className="bg-card hover:border-foreground/25 group flex items-center gap-3 rounded-2xl border px-4 py-3.5 transition-colors"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{l.title}</span>
                      {l.couponCode && (
                        <span className="text-brand-ink text-xs">
                          Code <span className="figure font-semibold">{l.couponCode}</span>
                        </span>
                      )}
                    </span>
                    <ArrowUpRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground mt-2 text-xs">Affiliate links: {first} may earn a commission.</p>
          </section>
        )}

        {/* Contact */}
        <section id="work-with-me" className="mt-14 scroll-mt-8">
          <h2 className="headline text-4xl">
            Work with <em>{first}.</em>
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            Tell {first} about your campaign. Replies usually come within two working days.
            {ws.contactEmail && (
              <>
                {" "}
                Or email{" "}
                <a href={`mailto:${ws.contactEmail}`} className="text-foreground inline-flex items-center gap-1 underline underline-offset-2">
                  <Mail className="size-3.5" />
                  {ws.contactEmail}
                </a>
                .
              </>
            )}
          </p>
          <div className="bg-card mt-6 rounded-2xl border p-5 sm:p-6">
            <InquiryForm handle={ws.handle} name={first} turnstileKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined} />
          </div>
        </section>
      </main>

      <footer className="relative border-t">
        <div className="text-muted-foreground mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-5 text-xs">
          <span>Media kit for {ws.name}</span>
          <Link href="/" className="hover:text-foreground inline-flex items-center gap-1.5">
            <LogoMark size={16} /> Made with {APP_NAME}
          </Link>
        </div>
      </footer>
    </div>
  );
}
