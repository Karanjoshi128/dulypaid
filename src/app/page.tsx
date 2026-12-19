import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";
import { MediaKitMock } from "@/components/marketing/media-kit-mock";
import { computeBreakdown } from "@/lib/finance";
import { MoneyBar } from "@/components/marketing/landing/money-bar";
import {
  BrandLinkMock,
  DealsBoardMock,
  ExampleTag,
  InquiryToDealMock,
  LandedSticker,
  OpenedToast,
  PayPageCard,
  ReminderLadderMock,
  TaxCalendarMock,
  WhatsAppPhone,
} from "@/components/marketing/landing/mockups";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/brand";
import { features } from "@/lib/env";
import { LIMITS, PRICES } from "@/lib/plans";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: `${APP_NAME} · Brand deals, GST invoices and payment reminders for Indian creators`,
  description: APP_DESCRIPTION,
  alternates: { canonical: "/" },
};

const SOLO = computeBreakdown({ amount: 10_000_000, agencyFeeBps: 0, agencyFeeMode: "DEDUCTED", tdsBps: 1000, gstBps: 1800, supplyType: "INTRA" });

const LEAKS = [
  { n: "01", title: "Brands pay late.", body: "Day 30 becomes day 60, and nobody tells you." },
  { n: "02", title: "TDS goes unclaimed.", body: "10% is cut from every payment. Most creators never claim it back." },
  { n: "03", title: "Tax dates slip by.", body: "Miss a GST date and the late fee outlives the deal." },
];

const STEPS = [
  { n: "01", img: "/landing/invoice.png", title: "Add the deal", body: "Brand, fee and due date. Done in a minute." },
  { n: "02", img: "/landing/chat.png", title: "Send the invoice", body: "A GST invoice with a link the brand pays from." },
  { n: "03", img: "/landing/coin.png", title: "Get paid", body: "We remind you, and you nudge them, till it lands." },
];

const DOES = [
  "Works out TDS, GST and your manager's cut",
  "Makes numbered GST invoices",
  "Reminds you before and after due dates",
  "Exports everything for your CA",
];

const DOESNT = [
  "Hold your money. Brands pay you directly",
  "Take a cut of your deals",
  "Message a brand without you pressing send",
  "Show your income on your media kit",
];

const FAQ: [string, string][] = [
  [
    "Is it really free?",
    `Yes. Up to ${LIMITS.FREE.activeDeals} open deals and ${LIMITS.FREE.invoicesPerMonth} invoices a month, no card. During early access, everything is free.`,
  ],
  [
    "How do brands pay me?",
    `Straight to your UPI or bank account, from the invoice link. ${APP_NAME} never touches the money.`,
  ],
  [
    "Do I need GST registration?",
    "No. Without it, invoices go out without GST and the GST dates stay hidden.",
  ],
  [
    "My manager takes a cut. Does it handle that?",
    "Yes. Your manager or CA can also join your account with their own login.",
  ],
  [
    "Is my data safe?",
    "It's stored in India, behind your sign-in. Money data is never public. Export or delete it any time.",
  ],
];

export default function HomePage() {
  const signedIn = false;
  const primary = { href: "/login", label: "Start free" };
  const billingLive = features.billing();

  return (
    <div className="bg-background text-foreground min-h-dvh overflow-x-clip">
      <SiteHeader signedIn={signedIn} />
      <main>
        {/* ---------------------------------------------------------------- Hero */}
        <section aria-labelledby="hero-title" className="relative">
          <Wrap className="grid items-center gap-x-10 gap-y-14 pt-8 pb-16 sm:pt-12 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:pt-14 lg:pb-24">
            <div className="max-w-[40rem]">
              <p className="animate-rise inline-flex items-center gap-2 rounded-full bg-[#ffe1ec] px-3.5 py-1.5 text-[0.8125rem] font-bold text-[#a3164a] dark:bg-[#3a1626] dark:text-[#ffb3cd]">
                <span className="bg-brand size-1.5 rounded-full" aria-hidden />
                Early access · free for up to {LIMITS.FREE.activeDeals} open deals
              </p>
              <h1
                id="hero-title"
                className="headline animate-rise mt-6 text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.98] tracking-[-0.035em] [&_em]:text-[#f23d7e] dark:[&_em]:text-[#ff5c95]"
                style={{ animationDelay: "60ms" }}
              >
                Stop chasing brands for your <em>money.</em>
              </h1>
              <p
                className="text-muted-foreground animate-rise mt-6 max-w-[34rem] text-lg leading-relaxed text-pretty sm:text-xl"
                style={{ animationDelay: "120ms" }}
              >
                Send a GST invoice with a pay link. {APP_NAME} reminds the brand until the money lands.
              </p>
              <div className="animate-rise mt-8 flex flex-col gap-3 min-[26rem]:flex-row" style={{ animationDelay: "180ms" }}>
                <Button
                  render={<Link href={primary.href} />}
                  variant="brand"
                  size="xl"
                  className="shadow-pop pop-press border-foreground h-14 border-2 px-8 text-[1.0625rem]"
                >
                  {primary.label}
                  <ArrowRight className="size-[1.125rem]" strokeWidth={2.4} />
                </Button>
                <Button render={<Link href="#how" />} variant="outline" size="xl" className="h-14 border-2 px-7 text-[1.0625rem]">
                  See how it works
                  <ArrowDown className="size-[1.125rem]" />
                </Button>
              </div>
              <ul className="text-muted-foreground animate-rise mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold" style={{ animationDelay: "240ms" }}>
                {["No card needed", "Made for Indian tax", "Works on your phone"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <Check className="text-paid-ink size-4" strokeWidth={3} /> {t}
                  </li>
                ))}
              </ul>
            </div>

            {/* The product, doing the job: pay page, the nudge, the brand opening it, the money landing. */}
            {/* Reading order, left to right: the pay page the brand gets, the nudge that carries it, the toast when
                they open it, the money landing. Nothing covers the QR or the amount. */}
            <div className="relative mx-auto w-full max-w-[38rem] lg:mx-0 lg:justify-self-end">
              <div className="relative mx-auto h-[29rem] w-full sm:h-[37rem]">
                <PayPageCard className="animate-rise absolute inset-x-0 top-0 mx-auto w-[calc(100%-0.75rem)] max-w-[21rem] sm:right-auto sm:mx-0 sm:top-4 sm:w-[22rem] sm:max-w-full sm:-rotate-[1.5deg]" />
                <OpenedToast
                  className="animate-rise absolute top-[6.5rem] right-1 z-10 hidden rotate-[2deg] sm:flex"
                  style={{ animationDelay: "140ms" }}
                />
                <WhatsAppPhone
                  className="animate-rise absolute top-[11.5rem] right-0 z-20 hidden rotate-[3deg] sm:block"
                  style={{ animationDelay: "220ms" }}
                />
                <LandedSticker
                  className="animate-rise absolute right-3 bottom-0 z-30 w-[14rem] rotate-[-2deg] sm:right-auto sm:bottom-6 sm:left-6 sm:w-[15rem] sm:rotate-[-3deg]"
                  style={{ animationDelay: "320ms" }}
                />
                <span
                  className="pop-sm animate-rise absolute right-6 bottom-0 z-30 hidden rotate-[3deg] rounded-full bg-[#b9a6ff] px-4 py-2 text-[0.9375rem] font-extrabold text-[#25170e] sm:block"
                  style={{ animationDelay: "400ms" }}
                >
                  &ldquo;Payment kab aayega?&rdquo; Sorted.
                </span>
              </div>
              <ExampleTag className="absolute -bottom-8 left-1/2 -translate-x-1/2" />
            </div>
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- Where the money leaks */}
        <section aria-labelledby="leaks-title">
          <Wrap className="grid items-center gap-12 py-20 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-28">
            <div>
              <Kicker>The problem</Kicker>
              <h2 id="leaks-title" className="headline mt-4 max-w-[16ch] text-4xl sm:text-5xl lg:text-[3.5rem]">
                Where a creator&apos;s money leaks.
              </h2>
              <p className="text-muted-foreground mt-5 max-w-lg text-lg leading-relaxed">
                DMs, a Word invoice, a spreadsheet, and &ldquo;just following up&rdquo;.
              </p>
              <Image
                src="/landing/problem.png"
                alt=""
                width={1200}
                height={806}
                sizes="(min-width: 1024px) 40vw, 90vw"
                className="mt-8 hidden h-auto w-full max-w-md lg:block"
              />
            </div>
            <ol className="space-y-4">
              {LEAKS.map((l) => (
                <li key={l.n} className="bg-card flex gap-5 rounded-[22px] border-[1.5px] p-5 sm:p-7">
                  <span className="figure-display text-brand-ink text-2xl leading-none">{l.n}</span>
                  <div>
                    <h3 className="font-display text-xl leading-snug font-semibold tracking-[-0.015em] sm:text-2xl">{l.title}</h3>
                    <p className="text-muted-foreground mt-2 leading-relaxed">{l.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- How it works */}
        <section id="how" aria-labelledby="how-title" className="bg-canvas scroll-mt-20">
          <Wrap className="py-20 lg:py-28">
            <div className="mx-auto max-w-2xl text-center">
              <Kicker center>How it works</Kicker>
              <h2 id="how-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Every brand deal, from DM to <em>bank.</em>
              </h2>
            </div>
            <ol className="relative mt-14 grid gap-5 md:grid-cols-3 md:gap-6">
              <span
                aria-hidden
                className="absolute top-[4.25rem] right-[16%] left-[16%] hidden border-t-2 border-dashed border-[var(--color-input)] md:block"
              />
              {STEPS.map((s) => (
                <li key={s.n} className="bg-card relative flex items-center gap-4 rounded-[22px] border-[1.5px] p-5 md:block md:p-7 md:text-center">
                  <Image src={s.img} alt="" width={512} height={512} className="size-16 shrink-0 object-contain md:mx-auto md:size-28" />
                  <div>
                    <div className="figure text-muted-foreground text-sm font-bold md:mt-4">{s.n}</div>
                    <h3 className="font-display mt-0.5 text-xl font-semibold tracking-[-0.015em] md:mt-1 md:text-2xl">{s.title}</h3>
                    <p className="text-muted-foreground mt-1 leading-relaxed md:mx-auto md:mt-2 md:max-w-xs">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- Feature rows */}
        <section id="features" aria-labelledby="features-title" className="scroll-mt-20">
          <Wrap className="py-20 lg:py-28">
            <div className="max-w-2xl">
              <Kicker>What it does</Kicker>
              <h2 id="features-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Everything after &ldquo;yes&rdquo; to a brand.
              </h2>
            </div>

            <div className="mt-16 space-y-20 lg:mt-20 lg:space-y-28">
              <FeatureRow
                eyebrow="Deals"
                title={<>Every deal on one board.</>}
                body="See who's paid, who's late, and what you'll take home."
                visual={<DealsBoardMock />}
              />
              <FeatureRow
                flip
                eyebrow="Get paid"
                title={<>A link brands can pay from.</>}
                body="UPI QR, bank details and the PDF on one page. You see when they open it."
                visual={
                  <div className="flex justify-center py-2">
                    <BrandLinkMock className="rotate-[-1deg]" />
                  </div>
                }
              />
              <FeatureRow
                eyebrow="Reminders"
                title={<>Polite on day one. Firm by day thirty.</>}
                body="Ready-to-send nudges on email and WhatsApp. You press send."
                visual={<ReminderLadderMock className="mx-auto max-w-[30rem]" />}
              />
              <FeatureRow
                flip
                eyebrow="Tax"
                title={<>Never miss a tax date.</>}
                body="GST, TDS and advance tax dates in one calendar, with what's due."
                visual={<TaxCalendarMock className="mx-auto max-w-[28rem]" />}
              />
              <FeatureRow
                eyebrow="Media kit"
                title={<>A media kit with your own link.</>}
                body="Brands see your audience and rates. Their inquiries land in your deals."
                visual={
                  <div className="relative flex justify-center">
                    <MediaKitMock className="rotate-2" />
                    <InquiryToDealMock className="absolute bottom-10 -left-2 -rotate-3 sm:left-2" />
                  </div>
                }
                cta={
                  <Link href="/c/aanya-demo" className="text-foreground inline-flex items-center gap-1.5 font-bold underline-offset-4 hover:underline">
                    See a sample media kit <ArrowRight className="size-4" />
                  </Link>
                }
              />
            </div>
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- Calculator */}
        <section id="calculator" aria-labelledby="calc-title" className="bg-canvas scroll-mt-20">
          <Wrap className="grid items-center gap-12 py-20 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16 lg:py-28">
            <div>
              <Kicker>Try it</Kicker>
              <h2 id="calc-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Where your ₹1 lakh actually goes.
              </h2>
              <p className="text-muted-foreground mt-5 max-w-lg text-lg leading-relaxed text-pretty">
                {formatINR(SOLO.netReceivable)} reaches your bank. {formatINR(SOLO.tds)} is TDS you can claim back. Add
                your manager&apos;s cut and watch it change.
              </p>
            </div>
            <MoneyBar />
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- Pricing */}
        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20">
          <Wrap className="py-20 lg:py-28">
            <div className="mx-auto max-w-2xl text-center">
              <Kicker center>Pricing</Kicker>
              <h2 id="pricing-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Simple pricing. Free to start.
              </h2>
              <p className="text-muted-foreground mt-4 text-lg">
                {billingLive
                  ? "Start free. Upgrade when you outgrow it."
                  : `Everything is free while ${APP_NAME} is in early access. These are the prices after.`}
              </p>
            </div>
            <div className="mx-auto mt-12 grid max-w-4xl gap-5 md:grid-cols-2 md:items-stretch">
              <PlanCard
                name="Free"
                price="₹0"
                period="forever"
                lines={[
                  `${LIMITS.FREE.activeDeals} open deals at a time`,
                  `${LIMITS.FREE.invoicesPerMonth} GST invoices a month`,
                  "Pay links, reminders and tax calendar",
                  "Media kit",
                ]}
                cta={primary}
              />
              <PlanCard
                featured
                name="Pro"
                ctaLabel={billingLive ? undefined : "Try Pro free"}
                price={formatINR(PRICES.monthly)}
                period={`a month, or ${formatINR(PRICES.yearly)} a year`}
                lines={[
                  "Unlimited deals and invoices",
                  "Invoices and nudges emailed for you",
                  "Files and contracts on every deal",
                  "Your manager and CA on the team",
                ]}
                cta={primary}
              />
            </div>
            <p className="text-muted-foreground mt-6 text-center text-sm">
              Prices exclude GST. Cancel any time.
            </p>
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- Trust */}
        <section aria-labelledby="trust-title" className="bg-canvas">
          <Wrap className="py-20 lg:py-28">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
              <div>
                <Kicker>Straight answers</Kicker>
                <h2 id="trust-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                  What we do, and what we don&apos;t.
                </h2>
                <p className="text-muted-foreground mt-5 max-w-md text-lg leading-relaxed">
                  Made in India. No ads, and we never touch your money.
                </p>
                <Image src="/landing/calendar.png" alt="" width={512} height={504} className="mt-8 hidden size-32 object-contain lg:block" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TrustList title={`${APP_NAME} does`} items={DOES} good />
                <TrustList title={`${APP_NAME} doesn't`} items={DOESNT} />
              </div>
            </div>
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- FAQ */}
        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20">
          <Wrap className="grid gap-10 py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:py-28">
            <div>
              <Kicker>FAQ</Kicker>
              <h2 id="faq-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Questions, answered.
              </h2>
              <p className="text-muted-foreground mt-5 max-w-sm leading-relaxed">
                Something else?{" "}
                <Link href="/contact" className="text-foreground font-bold underline underline-offset-4">
                  Ask us
                </Link>
                .
              </p>
            </div>
            <div className="space-y-3">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group bg-card rounded-[18px] border-[1.5px] open:border-foreground/25">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[18px] px-5 py-4 text-[1.0625rem] font-bold [&::-webkit-details-marker]:hidden">
                    {q}
                    <span
                      aria-hidden
                      className="border-foreground/20 grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] transition-transform group-open:rotate-45 motion-reduce:transition-none"
                    >
                      <Plus className="size-3.5" strokeWidth={2.6} />
                    </span>
                  </summary>
                  <p className="text-muted-foreground px-5 pb-5 leading-relaxed">{a}</p>
                </details>
              ))}
            </div>
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- Closing CTA */}
        <section aria-labelledby="cta-title" className="pb-20 lg:pb-28">
          <Wrap>
            <div className="bg-brand pop relative grid items-center gap-8 overflow-hidden rounded-[32px] px-6 py-12 text-[#25170e] sm:px-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:px-16 lg:py-16">
              <div>
                <h2 id="cta-title" className="headline text-4xl sm:text-5xl lg:text-[3.5rem] [&_em]:text-current">
                  Stop chasing. Start getting <em>paid.</em>
                </h2>
                <p className="mt-4 max-w-md text-lg leading-relaxed font-semibold">
                  Free to start. Takes ten minutes.
                </p>
                <Button render={<Link href={primary.href} />} size="xl" className="pop-press mt-8 h-14 border-2 border-[#25170e] px-8 text-[1.0625rem]">
                  {primary.label}
                  <ArrowRight />
                </Button>
              </div>
              <Image
                src="/landing/closing.png"
                alt=""
                width={1200}
                height={800}
                sizes="(min-width: 1024px) 40vw, 90vw"
                className="h-auto w-full rounded-[24px] bg-[#fff7ec] lg:justify-self-end"
              />
            </div>
          </Wrap>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Wrap({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[90rem] px-5 sm:px-8 xl:px-[4.5rem]", className)}>{children}</div>;
}

function Kicker({ children, center }: { children: React.ReactNode; center?: boolean }) {
  return (
    <div className={cn("label-caps flex items-center gap-2", center && "justify-center")}>
      <span className="tally text-brand" /> {children}
    </div>
  );
}

function FeatureRow({
  eyebrow,
  title,
  body,
  visual,
  flip,
  cta,
}: {
  eyebrow: string;
  title: React.ReactNode;
  body: string;
  visual: React.ReactNode;
  flip?: boolean;
  cta?: React.ReactNode;
}) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={cn("max-w-xl", flip && "lg:order-2")}>
        <div className="label-caps text-brand-ink">{eyebrow}</div>
        <h3 className="font-display mt-3 text-3xl leading-[1.08] font-semibold tracking-[-0.025em] sm:text-[2.5rem]">{title}</h3>
        <p className="text-muted-foreground mt-4 text-lg leading-relaxed">{body}</p>
        {cta && <div className="mt-6">{cta}</div>}
      </div>
      <div className={cn("bg-canvas relative min-w-0 rounded-[32px] p-5 sm:p-8 lg:p-10", flip && "lg:order-1")}>
        {visual}
        <ExampleTag className="absolute top-4 right-4" />
      </div>
    </div>
  );
}

function TrustList({ title, items, good }: { title: string; items: string[]; good?: boolean }) {
  return (
    <div className={cn("bg-card rounded-[22px] p-6", good ? "pop" : "border-[1.5px]")}>
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      <ul className="mt-4 space-y-3">
        {items.map((i) => (
          <li key={i} className="flex items-start gap-2.5 text-[0.9375rem] leading-snug">
            <span
              className={cn(
                "mt-px grid size-5 shrink-0 place-items-center rounded-full",
                good ? "bg-paid/15 text-paid-ink" : "bg-late/12 text-late-ink",
              )}
            >
              {good ? <Check className="size-3.5" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={3} />}
            </span>
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlanCard({
  name,
  price,
  period,
  lines,
  cta,
  featured,
  ctaLabel,
}: {
  name: string;
  price: string;
  period: string;
  lines: string[];
  cta: { href: string; label: string };
  featured?: boolean;
  ctaLabel?: string;
}) {
  return (
    <div className={cn("bg-card relative flex flex-col rounded-[24px] p-7 sm:p-8", featured ? "pop" : "border-[1.5px]")}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-2xl font-semibold">{name}</h3>
        {featured && <span className="bg-mari rounded-full px-2.5 py-0.5 text-xs font-extrabold text-[#25170e]">Most useful</span>}
      </div>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-2">
        <span className="figure-display text-5xl">{price}</span>
        <span className="text-muted-foreground text-sm font-semibold">{period}</span>
      </div>
      <ul className="mt-6 flex-1 space-y-2.5">
        {lines.map((l) => (
          <li key={l} className="flex items-start gap-2.5 text-[0.9375rem]">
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
        className={cn("mt-7", featured && "shadow-pop-sm pop-press border-2")}
      >
        {ctaLabel ?? cta.label}
      </Button>
    </div>
  );
}

