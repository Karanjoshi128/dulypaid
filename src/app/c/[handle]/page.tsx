import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowUpRight, Mail } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { APP_NAME, appUrl } from "@/lib/brand";
import { formatINR } from "@/lib/money";
import { PLATFORM_LABEL, type PlatformId } from "@/lib/labels";
import { PlatformIcon } from "@/components/platform-icons";
import { BrandMonogram } from "@/components/bits";
import { LogoMark } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { InquiryForm } from "./inquiry-form";
import { KitBand, KitStats, kitChip, kitLine } from "./kit-parts";
import { WhatsAppIcon } from "./wa-icon";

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
  const first = ws.name.split(" ")[0];
  const base = appUrl();
  const url = `${base}/c/${ws.handle}`;
  const line = kitLine(ws.niches, ws.location, ws.languages);
  const updated = ws.socials.length ? ws.socials.map((s) => s.updatedAt).sort((a, b) => b.getTime() - a.getTime())[0] : null;
  const share = `https://wa.me/?text=${encodeURIComponent(`${ws.name}'s media kit: ${url}`)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    name: `${ws.name} · Media kit`,
    mainEntity: {
      "@type": "Person",
      name: ws.name,
      ...(ws.bio ? { description: ws.bio } : {}),
      ...(ws.avatarUrl ? { image: ws.avatarUrl } : {}),
      ...(ws.location ? { homeLocation: { "@type": "Place", name: ws.location } } : {}),
      ...(ws.languages.length ? { knowsLanguage: ws.languages } : {}),
      ...(ws.niches.length ? { knowsAbout: ws.niches } : {}),
      sameAs: ws.socials.map((s) => s.url).filter(Boolean),
    },
  };

  return (
    <div className="bg-background min-h-dvh">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <main className="mx-auto grid max-w-6xl lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-8 lg:px-8 lg:py-10 xl:grid-cols-[minmax(0,1fr)_26rem]">
        {/* The kit: on a phone it is the page; on a desktop, a card beside the inquiry form. */}
        <article aria-labelledby="kit-name" className="bg-card min-w-0 pb-8 lg:rounded-[28px] lg:border-[1.5px] lg:pb-10">
          <KitBand name={ws.name} avatarUrl={ws.avatarUrl} chip={kitChip(base, ws.handle)} className="lg:rounded-t-[26.5px]">
            <div className="flex items-center justify-between px-4 pt-3 lg:px-6 lg:pt-4">
              <span className="text-xs font-extrabold tracking-[0.07em] text-[#25170e] uppercase">Media kit</span>
              <ThemeToggle className="text-[#25170e] hover:bg-white/35 hover:text-[#25170e]" />
            </div>
          </KitBand>

          <div className="px-5 pt-[3.75rem] sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
            <h1 id="kit-name" className="headline text-[2rem] break-words sm:text-5xl">{ws.name}</h1>
            {line && <p className="text-muted-foreground mt-1.5 font-semibold sm:text-[1.0625rem]">{line}</p>}
            {ws.bio && <p className="mt-4 max-w-prose text-[0.9375rem] leading-relaxed text-pretty sm:text-base">{ws.bio}</p>}

            {ws.socials.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Profiles">
                {ws.socials.map((s) => {
                  const inner = (
                    <>
                      <PlatformIcon platform={s.platform} brand className="size-3.5" />
                      <span className="sr-only">{PLATFORM_LABEL[s.platform as PlatformId] ?? s.platform}: </span>
                      <span className="truncate">@{s.handle.replace(/^@/, "")}</span>
                    </>
                  );
                  const pill = "inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border-[1.5px] bg-card px-3 text-[0.8125rem] font-semibold";
                  return (
                    <li key={s.id} className="min-w-0 max-w-full">
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noopener noreferrer me" className={`${pill} hover:border-foreground transition-colors`}>
                          {inner}
                        </a>
                      ) : (
                        <span className={pill}>{inner}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {ws.socials.length > 0 && (
              <section aria-labelledby="kit-audience" className="mt-6">
                <h2 id="kit-audience" className="sr-only">
                  Audience
                </h2>
                <KitStats socials={ws.socials} />
                {updated && (
                  <p className="text-muted-foreground mt-2 text-xs">
                    Updated {updated.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}.
                  </p>
                )}
              </section>
            )}

            <section aria-labelledby="kit-rates" className="mt-7">
              <h2 id="kit-rates" className="text-[0.9375rem] font-extrabold sm:text-base">
                Rates
              </h2>
              {ws.rateCard.length === 0 ? (
                <p className="text-muted-foreground mt-2 text-sm">Rates on request. Send an inquiry and {first} will share them.</p>
              ) : (
                <>
                  <ul className="mt-1">
                    {ws.rateCard.map((r) => (
                      <li key={r.id} className="flex items-baseline justify-between gap-4 border-b-[1.5px] border-dashed py-3 last:border-b-0">
                        <div className="min-w-0">
                          <div className="font-semibold break-words">{r.title}</div>
                          {r.note && <div className="text-muted-foreground text-xs">{r.note}</div>}
                        </div>
                        {r.price > 0 ? (
                          <span className="figure-display shrink-0 text-base sm:text-lg">from {formatINR(r.price)}</span>
                        ) : (
                          <span className="figure-display text-muted-foreground shrink-0 text-base sm:text-lg">On request</span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p className="text-muted-foreground mt-1 text-xs">Excluding GST. Final pricing depends on usage rights and exclusivity.</p>
                </>
              )}
            </section>

            <div className="mt-5 flex flex-wrap gap-2">
              {ws.contactEmail && (
                <a href={`mailto:${ws.contactEmail}`} className={cn(buttonVariants({ variant: "outline" }), "min-w-[9.5rem] flex-1")}>
                  <Mail /> Email {first}
                </a>
              )}
              <a href={share} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "whatsapp" }), "min-w-[9.5rem] flex-1")}>
                <WhatsAppIcon className="size-4" />
                <span>
                  Share<span className="sr-only sm:not-sr-only"> on WhatsApp</span>
                </span>
              </a>
            </div>

            {ws.brands.length > 0 && (
              <section aria-labelledby="kit-brands" className="mt-8">
                <h2 id="kit-brands" className="text-[0.9375rem] font-extrabold sm:text-base">
                  Worked with
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {ws.brands.map((b) => (
                    <li key={b.id} className="bg-background flex min-w-0 items-center gap-2 rounded-[14px] py-1.5 pr-3.5 pl-1.5 text-sm font-semibold">
                      <BrandMonogram name={b.name} className="size-8 rounded-[10px] text-[0.625rem]" />
                      <span className="truncate">{b.name}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {ws.links.length > 0 && (
              <section aria-labelledby="kit-links" className="mt-8">
                <h2 id="kit-links" className="text-[0.9375rem] font-extrabold sm:text-base">
                  Shop my favourites
                </h2>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {ws.links.map((l) => (
                    <li key={l.id}>
                      <a
                        href={`/l/${l.slug}`}
                        rel="nofollow sponsored"
                        className="hover:border-foreground group flex items-center gap-3 rounded-[16px] border-[1.5px] px-4 py-3 transition-colors"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{l.title}</span>
                          {l.couponCode && (
                            <span className="text-brand-ink text-xs font-semibold">
                              Code <span className="font-mono font-bold">{l.couponCode}</span>
                            </span>
                          )}
                        </span>
                        <ArrowUpRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="text-muted-foreground mt-2 text-xs">Affiliate links: {first} may earn a commission.</p>
              </section>
            )}

            {/* Phones: rides along the bottom of the screen until the inquiry form arrives. */}
            <div className="sticky bottom-4 z-10 mt-8 lg:hidden">
              <a
                href="#work-with-me"
                className={cn(buttonVariants({ variant: "brand", size: "xl" }), "border-foreground pop-press shadow-pop h-14 w-full border-2 text-[1.0625rem]")}
              >
                Work with {first}
              </a>
            </div>
          </div>
        </article>

        <section
          id="work-with-me"
          aria-labelledby="kit-contact"
          className="min-w-0 scroll-mt-4 px-4 py-8 sm:px-6 lg:p-0 [@media(min-width:64rem)_and_(min-height:50rem)]:sticky [@media(min-width:64rem)_and_(min-height:50rem)]:top-10"
        >
          <div className="bg-card rounded-[22px] border-[1.5px] p-5 sm:p-6 lg:rounded-[28px] lg:p-7">
            <h2 id="kit-contact" className="headline text-[2rem]">
              Work with <em>{first}.</em>
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
              Tell {first} about your campaign. Replies usually come within two working days.
              {ws.contactEmail && (
                <>
                  {" "}
                  Or email{" "}
                  <a href={`mailto:${ws.contactEmail}`} className="text-foreground font-semibold break-words underline underline-offset-2">
                    {ws.contactEmail}
                  </a>
                  .
                </>
              )}
            </p>
            <div className="mt-5">
              <InquiryForm handle={ws.handle} name={first} turnstileKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined} />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-[1.5px]">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-5 text-xs font-semibold lg:px-8">
          <span>Media kit for {ws.name}</span>
          <Link href="/" className="hover:text-foreground inline-flex items-center gap-1.5">
            <LogoMark size={16} /> Made with {APP_NAME}
          </Link>
        </div>
      </footer>
    </div>
  );
}
