import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  FileText,
  IdCard,
  Landmark,
  Link2,
  Plus,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";
import { DealCalculator } from "@/components/marketing/deal-calculator";
import { MediaKitMock } from "@/components/marketing/media-kit-mock";
import {
  AvatarStack,
  KeepSticker,
  LateDealSticker,
  LilacSticker,
  ReceivedSticker,
  WhatsAppSticker,
} from "@/components/marketing/stickers";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/brand";
import { features } from "@/lib/env";
import { LIMITS, PRICES } from "@/lib/plans";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: `${APP_NAME} · Brand deals, GST invoices and TDS for Indian creators`,
  description: APP_DESCRIPTION,
  alternates: { canonical: "/" },
};

const FEATURES = [
  {
    icon: Wallet,
    title: "Every deal, worked out",
    body: "Agency fee, TDS and GST on every deal before the brand pays, so you know what's yours and what lands in the bank.",
  },
  {
    icon: Bell,
    title: "Reminders that nag for you",
    body: "Five days before a payment is due, the day after it isn't, and every draft, approval and go-live in between. One email each morning.",
  },
  {
    icon: FileText,
    title: "GST invoices in a minute",
    body: "Numbered in sequence for the year, CGST+SGST or IGST worked out from the brand's state, your bank and UPI details, emailed as a PDF.",
  },
  {
    icon: Landmark,
    title: "TDS you can actually claim",
    body: "Every deduction tracked by quarter, with a nudge to confirm it in Form 168 (the new 26AS) once the brand files.",
  },
  {
    icon: CalendarDays,
    title: "The tax calendar, handled",
    body: "GSTR-1, GSTR-3B, QRMP payments, advance tax and your ITR, until you mark them filed. Your CA will notice.",
  },
  {
    icon: Sparkles,
    title: "Paste the brief, get the deal",
    body: "Drop in the brand's email and the fee, deliverables, dates and terms fill themselves in for you to check.",
  },
  {
    icon: Link2,
    title: "Affiliate links that count",
    body: "Short links for Amazon, EarnKaro or Wishlink with click counts, coupon codes and a monthly earnings log.",
  },
  {
    icon: IdCard,
    title: "A media kit brands can use",
    body: "Your stats, rates and past brands on one public page. Inquiries arrive in your deals as leads.",
  },
  {
    icon: Users,
    title: "Built for managers too",
    body: "Run several creators from one login. Invite an accountant who can export and file, but not edit deals.",
  },
];

const INDIA = [
  ["CGST + SGST or IGST", "Picked from your state and the brand's, the way place of supply works."],
  ["SAC 998361", "The advertising and promotion code most creator invoices use. Editable."],
  ["TDS under s.393", "The Income-tax Act 2025 moved 194J, 194C and 194R into one section. Presets for each."],
  ["Form 168", "The replacement for Form 26AS. Reminders to check it once each quarter's TDS return is due."],
  ["GSTR-1 and GSTR-3B", "Monthly or QRMP, with the 22nd/24th split by state."],
  ["MSME 45-day rule", "If you're Udyam-registered, invoices and nudges say so, with interest worked out on late payments."],
  ["Advance tax", "15 June, September, December and March, with what's still due."],
  ["Exports under LUT", "Zero-rated invoices for foreign brands, with the declaration printed."],
];

const FAQ = [
  [
    "Do I need to be GST-registered?",
    "No. If you aren't, invoices are issued without GST and the GST deadlines are hidden. Registration is mandatory once your services cross ₹20 lakh a year (₹10 lakh in special category states).",
  ],
  [
    "Is this tax advice?",
    "No. It does the arithmetic and keeps the dates, using the standard rules. Rates and due dates are editable, and your CA should confirm anything you're unsure about.",
  ],
  [
    "My manager takes 20%. Does it handle that?",
    "Yes, both ways managers work: the agency keeps its cut before paying you (you invoice the rest), or you invoice the full amount and pay the agency yourself.",
  ],
  [
    "Can my manager or CA use it?",
    "Yes. Invite them as Manager (runs deals and invoices) or Accountant (reads everything, exports, marks returns filed). A manager can switch between several creators.",
  ],
  [
    "Where is my data stored, and who sees it?",
    "In a Postgres database on Supabase, behind your sign-in. Your public media kit shows only what you choose to publish. Money data is never public. You can export or delete everything at any time.",
  ],
  [
    "Can brands pay me through it?",
    `No. Brands pay you directly as they do today. ${APP_NAME} tracks what's owed, what arrived and what's late.`,
  ],
];

const DIGEST: { brand: string; what: string; detail: string; tone: "late" | "due" | "ink" | "tax" }[] = [
  { brand: "Glowkind", what: "Payment overdue by 12 days", detail: "₹94,400 outstanding · MSME interest so far ₹519", tone: "late" },
  { brand: "Northpeak Audio", what: "Payment due in 5 days", detail: "₹56,640 expected · due 30 Oct", tone: "due" },
  { brand: "Zeno Fitness", what: "Draft submission due in 3 days", detail: "1 Reel · due 28 Oct", tone: "ink" },
  { brand: "Masala Box", what: "Content is live. Raise the invoice", detail: "Everything went live 19 Oct", tone: "due" },
  { brand: "GSTR-1 for Oct", what: "Due in 18 days", detail: "11 Nov · mark it filed once done", tone: "tax" },
];

const TONE_TEXT = { late: "text-late-ink", due: "text-due-ink", ink: "text-foreground", tax: "text-tax-ink" } as const;

// Icon tiles cycle through the Studio pastels.
const TILE = ["tint-0", "tint-2", "tint-1", "tint-3", "tint-6", "tint-5"];

export default function HomePage() {
  // Static for speed and SEO; /login sends signed-in visitors straight to the app.
  const signedIn = false;
  const primary = { href: "/login", label: "Start free" };
  const mediaKit = { href: "/login?next=/media-kit", label: "Make my media kit" };
  const billingLive = features.billing();

  return (
    <div className="bg-background text-foreground min-h-dvh overflow-x-clip">
      <SiteHeader signedIn={signedIn} />
      <main>
        {/* Hero */}
        <section aria-labelledby="hero-title" className="relative overflow-x-clip">
          <div className="mx-auto max-w-[90rem] px-5 pt-10 pb-20 text-center sm:px-8 sm:pt-14 lg:pt-16 xl:px-[4.5rem] xl:pb-24">
            <p className="animate-rise mx-auto inline-flex max-w-full items-center rounded-full bg-[#ffe1ec] px-3.5 py-1.5 text-[0.8125rem] leading-snug font-bold text-balance text-[#b0124f] dark:bg-[#3a1626] dark:text-[#ffb3cd]">
              For creators who&apos;d rather make content than chase money
            </p>
            <h1
              id="hero-title"
              className="headline animate-rise mx-auto mt-6 text-[clamp(2.75rem,6.6vw,6rem)] leading-[0.98] tracking-[-0.035em] sm:mt-7 [&_em]:text-[#f23d7e] dark:[&_em]:text-[#ff5c95]"
              style={{ animationDelay: "60ms" }}
            >
              <span className="block">You make the content.</span>
              <span className="block">
                We make sure you <em>get paid.</em>
              </span>
            </h1>
            <p
              className="text-muted-foreground animate-rise mx-auto mt-6 max-w-[40rem] text-lg leading-relaxed text-pretty sm:mt-7 sm:text-xl"
              style={{ animationDelay: "120ms" }}
            >
              Deals, GST invoices, payment reminders and your media kit in one place. {APP_NAME} knows the agency cut
              and the TDS, so the number you see is the number you get.
            </p>

            {/* CTAs, then the sticker stage. On xl the stickers float around the CTAs;
                below that they reflow into a tidy scattered group under them. */}
            <div className="relative mt-9 flex flex-col items-center xl:min-h-[23rem]">
              <div className="animate-rise relative z-10 flex w-full flex-col justify-center gap-3 min-[26rem]:w-auto min-[26rem]:flex-row" style={{ animationDelay: "180ms" }}>
                <Button
                  render={<Link href={primary.href} />}
                  variant="brand"
                  size="xl"
                  className="shadow-pop pop-press border-foreground dark:border-foreground/90 h-[3.625rem] border-2 px-8 text-[1.0625rem]"
                >
                  {primary.label}
                  <ArrowRight className="size-[1.125rem]" strokeWidth={2.4} />
                </Button>
                <Button render={<Link href={mediaKit.href} />} variant="outline" size="xl" className="h-[3.625rem] border-2 px-7 text-[1.0625rem]">
                  {mediaKit.label}
                </Button>
              </div>

              <div className="order-1 mt-8 flex flex-col items-center xl:order-3 xl:mt-9">
                <AvatarStack />
                <p className="text-muted-foreground mt-2.5 text-sm font-semibold">
                  Free for up to {LIMITS.FREE.activeDeals} open deals at a time.
                  <br />
                  No card.
                </p>
              </div>

              <div
                aria-hidden
                className="order-2 mt-12 flex w-full max-w-[44rem] flex-wrap items-center justify-center gap-x-6 gap-y-7 px-1 sm:gap-y-8 lg:max-w-none xl:contents"
              >
                <LateDealSticker className="w-[17rem] max-w-full -rotate-3 xl:absolute xl:top-0 xl:left-0 xl:-rotate-5" />
                <KeepSticker className="w-[18rem] max-w-full rotate-3 xl:absolute xl:top-[-0.5rem] xl:right-4 xl:w-[18.75rem] xl:rotate-4" />
                <LilacSticker className="-rotate-2 xl:order-2 xl:mt-[5.5rem] xl:-translate-x-6 xl:-rotate-4" />
                <WhatsAppSticker className="w-[18rem] max-w-full rotate-2 xl:absolute xl:top-[11rem] xl:left-[4.5rem] xl:w-[18.75rem] xl:rotate-3" />
                <ReceivedSticker className="w-[17rem] max-w-full -rotate-2 xl:absolute xl:top-[12rem] xl:right-[3.5rem] xl:w-[17.5rem] xl:-rotate-3 min-[90rem]:right-[11rem]" />
              </div>
            </div>
          </div>
        </section>

        {/* The problem, in the creator's words */}
        <section aria-label="Why creators need this" className="bg-canvas">
          <div className="mx-auto grid max-w-7xl gap-4 px-5 py-14 sm:px-8 lg:grid-cols-3 lg:py-20">
            {[
              ["45 days", "is the standard brand payment cycle, from go-live. Most creators find out it's late by checking their bank."],
              ["3 deductions", "between the deal value and your account: the agency fee, TDS, and GST that you collect for the government."],
              ["11th, 20th, 15th", "GSTR-1, GSTR-3B and advance tax. Miss one and the late fees outlast the brand deal."],
            ].map(([big, body], i) => (
              <div
                key={big}
                className="bg-card rounded-[22px] border-[1.5px] p-6 sm:grid sm:grid-cols-[16rem_1fr] sm:items-center sm:gap-6 sm:p-7 lg:block"
              >
                <div className={cn("headline text-[2.25rem] xl:text-[2.75rem]", i === 0 && "text-late-ink")}>{big}</div>
                <p className="text-muted-foreground mt-3 leading-relaxed sm:mt-0 lg:mt-3">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Live calculator */}
        <section id="calculator" aria-labelledby="calc-title" className="scroll-mt-20">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:py-28">
            <div>
              <Kicker>Try it</Kicker>
              <h2 id="calc-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                The number you see is the number you <em>get.</em>
              </h2>
              <p className="text-muted-foreground mt-5 max-w-xl text-lg leading-relaxed text-pretty">
                A ₹1 lakh deal is ₹72,000 after your manager and TDS, ₹86,400 in the bank, and ₹14,400 of GST that was
                never yours. {APP_NAME} works all of it out, raises the invoice, and reminds you before the 45-day wait
                turns into 60.
              </p>
              <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5 text-sm font-semibold">
                {["Free plan, no card", "GST and TDS built in", "Works on your phone"].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="bg-paid/15 text-paid-ink grid size-5 place-items-center rounded-full">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <DealCalculator />
              <p className="text-muted-foreground mt-3 text-center text-xs">
                Change the numbers. This is the same math every deal in {APP_NAME} runs.
              </p>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" aria-labelledby="features-title" className="bg-canvas scroll-mt-16">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
            <div className="max-w-2xl">
              <Kicker>What it does</Kicker>
              <h2 id="features-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                The back office a creator business <em>needs.</em>
              </h2>
              <p className="text-muted-foreground mt-5 text-lg leading-relaxed">
                Not a spreadsheet, not a generic invoicing app. Built around how brand deals, managers and Indian tax
                actually work.
              </p>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f, i) => (
                <div key={f.title} className="bg-card h-full rounded-[22px] border-[1.5px] p-6">
                  <span className={cn("tint-bg grid size-11 place-items-center rounded-[14px]", TILE[i % TILE.length])}>
                    <f.icon className="size-5" />
                  </span>
                  <h3 className="font-display mt-5 text-xl leading-snug font-semibold tracking-[-0.015em]">{f.title}</h3>
                  <p className="text-muted-foreground mt-2 text-[0.9375rem] leading-relaxed">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Media kit */}
        <section id="media-kit" aria-labelledby="kit-title" className="scroll-mt-16">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
            <div className="grid grid-cols-1 items-center gap-12 overflow-hidden rounded-[32px] bg-[#ffe1ec] px-6 py-12 sm:px-12 md:grid-cols-[1.1fr_1fr] lg:px-16 lg:py-16 dark:bg-[#2a1520]">
              <div>
                <Kicker>Media kit</Kicker>
                <h2 id="kit-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                  A media kit brands <em>can use.</em>
                </h2>
                <p className="text-foreground/80 mt-5 max-w-lg text-lg leading-relaxed">
                  Your stats, rates and past brands on one public page. Inquiries arrive in your deals as leads.
                </p>
                <Button render={<Link href={mediaKit.href} />} size="xl" className="mt-8">
                  {mediaKit.label}
                  <ArrowRight />
                </Button>
              </div>
              <div className="flex min-w-0 justify-center md:justify-end">
                <MediaKitMock className="rotate-2" />
              </div>
            </div>
          </div>
        </section>

        {/* Digest preview */}
        <section aria-labelledby="digest-title" className="bg-canvas">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-24">
            <div>
              <Kicker>The morning email</Kicker>
              <h2 id="digest-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Nothing slips <em>through.</em>
              </h2>
              <p className="text-muted-foreground mt-5 max-w-lg text-lg leading-relaxed">
                Every morning at 8, one email with what needs you: who owes you, what&apos;s due this week, which draft
                is late and which return is coming. On quiet days, nothing.
              </p>
            </div>
            <div className="bg-card text-card-foreground pop rounded-[22px] p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <LogoMark size={22} />
                <Wordmark className="text-lg" />
                <span className="text-muted-foreground ml-auto text-xs font-semibold">8:02 am</span>
              </div>
              <div className="font-display mt-4 text-xl font-semibold">
                6 reminders, <span className="text-late-ink italic">1 overdue</span>
              </div>
              <ul className="mt-3 space-y-2">
                {DIGEST.map((d) => (
                  <li key={d.brand} className="bg-background flex items-start gap-3 rounded-2xl px-3 py-2.5">
                    {d.tone === "tax" ? (
                      <span aria-hidden className="tint-bg tint-1 grid size-9 shrink-0 place-items-center rounded-[11px]">
                        <Landmark className="size-4" />
                      </span>
                    ) : (
                      <BrandTile name={d.brand} />
                    )}
                    <div className="min-w-0 text-sm">
                      <span className="font-bold">{d.brand}</span>{" "}
                      <span className={cn("font-semibold", TONE_TEXT[d.tone])}>· {d.what}</span>
                      <div className="text-muted-foreground text-xs">{d.detail}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* India */}
        <section id="india" aria-labelledby="india-title" className="scroll-mt-16">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:py-28">
            <div>
              <Kicker>Indian tax, built in</Kicker>
              <h2 id="india-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Updated for the <em>new Income-tax Act.</em>
              </h2>
              <p className="text-muted-foreground mt-5 text-lg leading-relaxed">
                From 1 April 2026 the Income-tax Act 2025 renamed the sections brands quote at you. {APP_NAME} speaks both
                the old names and the new ones.
              </p>
            </div>
            <dl className="bg-card rounded-[22px] border-[1.5px] px-5 py-2 sm:px-7">
              {INDIA.map(([k, v], i) => (
                <div
                  key={k}
                  className={cn("grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-4", i > 0 && "border-t-[1.5px] border-dashed")}
                >
                  <dt className="font-bold">{k}</dt>
                  <dd className="text-muted-foreground text-sm leading-relaxed">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" aria-labelledby="pricing-title" className="bg-canvas scroll-mt-16">
          <div className="mx-auto max-w-5xl px-5 py-20 sm:px-8 lg:py-28">
            <div className="text-center">
              <Kicker center>Pricing</Kicker>
              <h2 id="pricing-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Less than one late fee, <em>a month.</em>
              </h2>
              {!billingLive && (
                <p className="text-muted-foreground mt-4">Everything is free while {APP_NAME} is in early access.</p>
              )}
            </div>
            <div className="mt-12 grid gap-5 md:grid-cols-2 md:items-start">
              <PlanCard
                name="Free"
                price="₹0"
                period="forever"
                lines={[
                  `${LIMITS.FREE.activeDeals} open deals at a time`,
                  `${LIMITS.FREE.invoicesPerMonth} GST invoices a month`,
                  "In-app reminders and the tax calendar",
                  "TDS tracker and CSV exports",
                  "Public media kit with inquiries",
                  `${LIMITS.FREE.affiliateLinks} tracked affiliate links`,
                ]}
                cta={primary}
              />
              <PlanCard
                featured
                name="Pro"
                price={formatINR(PRICES.monthly)}
                period={`a month, or ${formatINR(PRICES.yearly)} a year`}
                lines={[
                  "Unlimited deals and invoices",
                  "Invoices and payment nudges emailed to brands",
                  "Daily or weekly digest email",
                  "Paste a brief, get a filled-in deal",
                  "Contracts and files on every deal",
                  "Your manager, editor and CA on the team",
                  "Unlimited tracked links",
                ]}
                cta={primary}
              />
            </div>
            <p className="text-muted-foreground mt-6 text-center text-xs">Prices exclude GST. Cancel any time.</p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-16">
          <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8 lg:py-28">
            <h2 id="faq-title" className="headline text-4xl sm:text-5xl lg:text-[3.5rem]">
              Questions
            </h2>
            <div className="mt-8 space-y-3">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group bg-card rounded-[18px] border-[1.5px] open:border-foreground/25">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[18px] px-5 py-4 font-bold [&::-webkit-details-marker]:hidden">
                    {q}
                    <span
                      aria-hidden
                      className="border-foreground/20 grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] transition-transform group-open:rotate-45"
                    >
                      <Plus className="size-3.5" strokeWidth={2.6} />
                    </span>
                  </summary>
                  <p className="text-muted-foreground px-5 pb-5 leading-relaxed">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section aria-labelledby="cta-title" className="px-5 pb-20 sm:px-8 lg:pb-28">
          <div className="bg-brand text-brand-foreground pop relative mx-auto flex max-w-7xl flex-col items-start gap-8 overflow-hidden rounded-[32px] px-6 py-12 sm:px-12 md:flex-row md:items-end md:justify-between lg:px-16 lg:py-16">
            <h2
              id="cta-title"
              className="headline max-w-2xl text-4xl sm:text-5xl lg:text-[3.5rem] [&_em]:text-current"
            >
              Put this year&apos;s deals on the books <em>tonight.</em>
            </h2>
            <Button render={<Link href={primary.href} />} size="xl" className="shrink-0">
              {primary.label}
              <ArrowRight />
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Kicker({ children, center }: { children: React.ReactNode; center?: boolean }) {
  return (
    <div className={cn("label-caps flex items-center gap-2", center && "justify-center")}>
      <span className="tally text-brand" /> {children}
    </div>
  );
}

function BrandTile({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const tint = { Glowkind: "tint-0", "Northpeak Audio": "tint-1", "Zeno Fitness": "tint-3", "Masala Box": "tint-2" }[name] ?? "tint-4";
  return (
    <span aria-hidden className={cn("tint-bg grid size-9 shrink-0 place-items-center rounded-[11px] text-xs font-extrabold", tint)}>
      {initials.length > 1 ? initials : name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function PlanCard({
  name,
  price,
  period,
  lines,
  cta,
  featured,
}: {
  name: string;
  price: string;
  period: string;
  lines: string[];
  cta: { href: string; label: string };
  featured?: boolean;
}) {
  return (
    <div className={cn("bg-card relative flex flex-col rounded-[22px] p-7", featured ? "pop" : "border-[1.5px]")}>
      <h3 className="font-display text-2xl font-semibold">{name}</h3>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-2">
        <span className="figure-display text-5xl">{price}</span>
        <span className="text-muted-foreground text-sm font-semibold">{period}</span>
      </div>
      <ul className="mt-6 flex-1 space-y-2.5">
        {lines.map((l) => (
          <li key={l} className="flex items-start gap-2.5 text-sm">
            <span className="bg-paid/15 text-paid-ink mt-px grid size-5 shrink-0 place-items-center rounded-full">
              <Check className="size-3.5" strokeWidth={3} />
            </span>
            {l}
          </li>
        ))}
      </ul>
      <Button
        render={<Link href={cta.href} />}
        variant={featured ? "brand" : "outline"}
        size="lg"
        className={cn("mt-7", featured && "shadow-pop-sm border-2")}
      >
        {cta.label}
      </Button>
    </div>
  );
}
