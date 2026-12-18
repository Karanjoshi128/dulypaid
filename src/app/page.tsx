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

const COMPLIANCE = ["CGST + SGST / IGST", "SAC 998361", "TDS u/s 393", "Form 168", "GSTR-1 & 3B", "MSME 45-day rule", "Advance tax", "Export under LUT"];

const LEAKS = [
  {
    n: "01",
    title: "Brands pay on day 60, not day 30.",
    body: "Payment terms start at go-live, finance runs once a month, and nobody tells you the invoice is stuck. You find out by checking your bank.",
  },
  {
    n: "02",
    title: "TDS gets deducted and never claimed.",
    body: "10% leaves every payment. Unless someone matches it to Form 168 at year end, it stays with the government.",
  },
  {
    n: "03",
    title: "GST dates sneak up.",
    body: "GSTR-1 on the 11th, GSTR-3B on the 20th, advance tax four times a year. Late fees outlast the brand deal.",
  },
];

const STEPS = [
  {
    n: "01",
    img: "/landing/invoice.png",
    title: "Add the deal",
    body: "Paste the brief or the brand's email. Fee, deliverables, dates and payment terms fill in for you to check.",
  },
  {
    n: "02",
    img: "/landing/chat.png",
    title: "Raise the invoice, share the link",
    body: "A numbered GST invoice in a minute, plus a page the brand can pay from by UPI or bank transfer.",
  },
  {
    n: "03",
    img: "/landing/coin.png",
    title: "Get paid, on time",
    body: "Reminders go out before and after the due date, on email and WhatsApp, until the money lands.",
  },
];

const INDIA: [string, string][] = [
  ["CGST + SGST or IGST", "Picked from your state and the brand's, the way place of supply works."],
  ["SAC 998361", "The advertising and promotion code most creator invoices use. Editable."],
  ["TDS under s.393", "The Income-tax Act 2025 folded 194J, 194C and 194R into one section. Presets for each."],
  ["Form 168", "The new 26AS. A nudge to check your TDS credits once each quarter's return is due."],
  ["GSTR-1 and GSTR-3B", "Monthly or quarterly (QRMP), with the 22nd/24th split by state."],
  ["MSME 45-day rule", "If you're Udyam-registered, nudges cite the Act and work out the interest on late payments."],
  ["Advance tax", "15 June, September, December and March, with what's still due."],
  ["Exports under LUT", "Zero-rated invoices for foreign brands, with the declaration printed."],
];

const DOES = [
  "Works out your agency cut, TDS and GST on every deal",
  "Numbers your GST invoices in sequence for the year",
  "Gives brands a page with UPI and bank details",
  "Reminds you, and nudges brands, before and after due dates",
  "Keeps the tax calendar until you mark returns filed",
  "Exports everything to CSV for your CA, any time",
];

const DOESNT = [
  "Hold your money. Brands pay you directly",
  "Take a commission on your deals",
  "Message a brand without you pressing send",
  "Show your income on your public media kit",
  "File returns for you or give tax advice",
  "Keep your data if you delete your account",
];

const FAQ: [string, string][] = [
  [
    "Is it really free?",
    `Yes, for up to ${LIMITS.FREE.activeDeals} open deals at a time and ${LIMITS.FREE.invoicesPerMonth} invoices a month, with no card. Pro removes the limits and emails invoices and nudges to brands for you. While ${APP_NAME} is in early access, everything is free.`,
  ],
  [
    "How do brands pay me?",
    `Directly, as they do today. Each invoice gets a private page with a UPI QR code and your bank details. The brand pays you, and can press "I've paid" so you know to check. ${APP_NAME} never touches the money.`,
  ],
  [
    "Do I need to be GST-registered?",
    "No. If you aren't, invoices go out without GST and the GST deadlines stay hidden. Registration is mandatory once your services cross ₹20 lakh a year (₹10 lakh in special category states).",
  ],
  [
    "My manager takes 20%. Does it handle that?",
    "Yes, both ways managers work: the agency keeps its cut before paying you (you invoice the rest), or you invoice the full amount and pay the agency yourself.",
  ],
  [
    "Can my manager or CA use it?",
    "Yes. Invite them as Manager (runs deals and invoices) or Accountant (reads everything, exports, marks returns filed). A manager can switch between several creators from one login.",
  ],
  [
    "Is this tax advice?",
    "No. It does the arithmetic and keeps the dates, using the standard rules. Rates and due dates are editable, and your CA should confirm anything you're unsure about.",
  ],
  [
    "Where is my data, and what happens if I leave?",
    "In a Postgres database in Mumbai, behind your sign-in. Your media kit shows only what you choose to publish; money data is never public. Export everything to CSV at any time, and deleting your account deletes your workspace.",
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
                {APP_NAME} raises the GST invoice, gives the brand a page they can pay from, nudges them on email and
                WhatsApp, and shows what reaches your bank after TDS and your manager&apos;s cut.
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
                <PayPageCard className="animate-rise absolute inset-x-0 top-0 mx-auto -rotate-[1.5deg] sm:right-auto sm:mx-0 sm:top-4" />
                <OpenedToast
                  className="animate-rise absolute top-[6.5rem] right-1 z-10 hidden rotate-[2deg] sm:flex"
                  style={{ animationDelay: "140ms" }}
                />
                <WhatsAppPhone
                  className="animate-rise absolute top-[11.5rem] right-0 z-20 hidden rotate-[3deg] sm:block"
                  style={{ animationDelay: "220ms" }}
                />
                <LandedSticker
                  className="animate-rise absolute right-2 bottom-0 z-30 rotate-[-3deg] sm:right-auto sm:bottom-6 sm:left-6"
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

        {/* ---------------------------------------------------------------- Compliance strip */}
        <section aria-label="Indian tax rules built in" className="border-y-[1.5px]">
          <Wrap className="flex flex-col gap-4 py-6 lg:flex-row lg:items-center lg:gap-8">
            <p className="label-caps shrink-0">Built for Indian creator tax, FY 2026-27</p>
            <ul className="flex flex-wrap gap-2">
              {COMPLIANCE.map((c) => (
                <li key={c} className="bg-card rounded-full border-[1.5px] px-3 py-1 text-[0.8125rem] font-bold">
                  {c}
                </li>
              ))}
            </ul>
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
                One ₹1 lakh deal today: a DM thread, an invoice made in Word, a spreadsheet, and four &ldquo;just following
                up&rdquo; messages.
              </p>
              <Image
                src="/landing/problem.png"
                alt=""
                width={1200}
                height={806}
                sizes="(min-width: 1024px) 40vw, 90vw"
                className="mt-8 h-auto w-full max-w-md"
              />
            </div>
            <ol className="space-y-4">
              {LEAKS.map((l) => (
                <li key={l.n} className="bg-card flex gap-5 rounded-[22px] border-[1.5px] p-6 sm:p-7">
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
                <li key={s.n} className="bg-card relative rounded-[22px] border-[1.5px] p-6 text-center sm:p-7">
                  <Image src={s.img} alt="" width={512} height={512} className="mx-auto size-24 object-contain sm:size-28" />
                  <div className="figure text-muted-foreground mt-4 text-sm font-bold">{s.n}</div>
                  <h3 className="font-display mt-1 text-2xl font-semibold tracking-[-0.015em]">{s.title}</h3>
                  <p className="text-muted-foreground mx-auto mt-2 max-w-xs leading-relaxed">{s.body}</p>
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
                The back office your creator business needs.
              </h2>
              <p className="text-muted-foreground mt-5 text-lg leading-relaxed">
                Not a spreadsheet, not a generic invoicing app. Built around how brand deals, managers and Indian tax
                actually work.
              </p>
            </div>

            <div className="mt-16 space-y-20 lg:mt-20 lg:space-y-28">
              <FeatureRow
                eyebrow="Deals"
                title={<>Every deal on one board.</>}
                body="Talking, creating, live and paid, with the late ones impossible to miss. Each deal knows its deliverables, dates, usage rights and what you'll actually take home."
                points={["Paste a brief, get a filled-in deal", "Draft, approval and go-live dates in one place", "Barter deals tracked with their value"]}
                visual={<DealsBoardMock />}
              />
              <FeatureRow
                flip
                eyebrow="Get paid"
                title={<>A link brands can actually pay from.</>}
                body="Every invoice gets a private page with a UPI QR code, your bank details and the PDF. You see when the brand opens it, and they can tell you when it's paid."
                points={["UPI amount and invoice number pre-filled", "“Opened” and “says it's paid” alerts", "Your name on the page, not ours"]}
                visual={
                  <div className="flex justify-center py-2">
                    <BrandLinkMock className="rotate-[-1deg]" />
                  </div>
                }
              />
              <FeatureRow
                eyebrow="Reminders"
                title={<>Polite on day one. Firm by day thirty.</>}
                body="A heads-up before the due date, a nudge the day after, and a firm note citing the MSME Act when it drags on. Each one is written for you and goes out when you press send."
                points={["Email and WhatsApp, with the pay link", "MSME interest worked out to the day", "One morning email with everything due"]}
                visual={<ReminderLadderMock className="mx-auto max-w-[30rem]" />}
              />
              <FeatureRow
                flip
                eyebrow="Tax"
                title={<>GST, TDS and advance tax, on one calendar.</>}
                body="Returns and instalments stay on the calendar until you mark them filed. Every rupee of TDS a brand deducts is tracked by quarter, ready to match against Form 168."
                points={["GSTR-1, GSTR-3B and QRMP dates by state", "TDS to claim, brand by brand", "CSV exports your CA will like"]}
                visual={<TaxCalendarMock className="mx-auto max-w-[28rem]" />}
              />
              <FeatureRow
                eyebrow="Media kit"
                title={<>A media kit brands can use.</>}
                body="Your audience, rates and past brands on one public page with your own link. Inquiries arrive in your deals as leads, so nothing gets lost in DMs."
                points={["Live link, always up to date", "Rates shown only if you want", "Inquiries become deals in one tap"]}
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
                With 10% TDS and no manager, a ₹1 lakh deal puts {formatINR(SOLO.netReceivable)} in your bank as
                earnings, leaves {formatINR(SOLO.tds)} of TDS to claim against your tax, and brings{" "}
                {formatINR(SOLO.gst)} of GST that was never yours. Add your manager&apos;s cut and see it change: this is
                the same maths every deal in {APP_NAME} runs.
              </p>
            </div>
            <MoneyBar />
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- India */}
        <section id="india" aria-labelledby="india-title" className="scroll-mt-20">
          <Wrap className="py-20 lg:py-28">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
              <div>
                <Kicker>Indian tax, built in</Kicker>
                <h2 id="india-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                  Speaks fluent GST (and TDS).
                </h2>
              </div>
              <p className="text-muted-foreground max-w-lg text-lg leading-relaxed lg:justify-self-end">
                Updated for the Income-tax Act 2025, which renamed the sections brands quote at you from 1 April 2026.
                {" "}{APP_NAME} speaks both the old names and the new ones.
              </p>
            </div>
            <dl className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {INDIA.map(([k, v]) => (
                <div key={k} className="bg-card rounded-[20px] border-[1.5px] p-5">
                  <dt className="font-bold">{k}</dt>
                  <dd className="text-muted-foreground mt-1.5 text-sm leading-relaxed">{v}</dd>
                </div>
              ))}
            </dl>
          </Wrap>
        </section>

        {/* ---------------------------------------------------------------- Audience */}
        <section aria-labelledby="who-title" className="bg-canvas">
          <Wrap className="py-20 lg:py-28">
            <div className="max-w-2xl">
              <Kicker>Who it&apos;s for</Kicker>
              <h2 id="who-title" className="headline mt-4 text-4xl sm:text-5xl lg:text-[3.5rem]">
                Run solo, or run a roster.
              </h2>
            </div>
            <div className="mt-12 grid gap-5 md:grid-cols-2">
              <Audience
                tint="bg-[#ffe1ec] dark:bg-[#3a1626]"
                title="Creators"
                line="Your money, your view."
                points={[
                  "Know what you'll take home before you say yes",
                  "Invoices, reminders and tax dates without a spreadsheet",
                  "A media kit that turns DMs into deals",
                ]}
              />
              <Audience
                tint="bg-[#e5e0ff] dark:bg-[#2c2557]"
                title="Managers and CAs"
                line="Every creator, one login."
                points={[
                  "Switch between creators from the account menu",
                  "Manager role runs deals and invoices",
                  "Accountant role reads, exports and marks returns filed, but can't edit deals",
                ]}
              />
            </div>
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
                  "Brand pay page with UPI QR",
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
                ctaLabel={billingLive ? undefined : "Try Pro free"}
                price={formatINR(PRICES.monthly)}
                period={`a month, or ${formatINR(PRICES.yearly)} a year`}
                lines={[
                  "Unlimited deals and invoices",
                  "Invoices and nudges emailed to brands",
                  "Daily or weekly digest email",
                  "Paste a brief, get a filled-in deal",
                  "Contracts and files on every deal",
                  "Your manager, editor and CA on the team",
                  "Unlimited tracked links",
                ]}
                cta={primary}
              />
            </div>
            <p className="text-muted-foreground mt-6 text-center text-sm">
              Prices exclude GST. No card for the free plan. Cancel any time. We never take a cut of your deals.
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
                  {APP_NAME} is a small, independent product built in India. No investors to please, no ads, and no
                  reason to touch your money.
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
                . A person replies, usually the same day.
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
                  Put this year&apos;s deals on the books tonight. It takes about ten minutes.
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
  points,
  visual,
  flip,
  cta,
}: {
  eyebrow: string;
  title: React.ReactNode;
  body: string;
  points: string[];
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
        <ul className="mt-6 space-y-2.5">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2.5 font-semibold">
              <span className="bg-paid/15 text-paid-ink mt-0.5 grid size-5 shrink-0 place-items-center rounded-full">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
              {p}
            </li>
          ))}
        </ul>
        {cta && <div className="mt-6">{cta}</div>}
      </div>
      <div className={cn("bg-canvas relative min-w-0 rounded-[32px] p-5 sm:p-8 lg:p-10", flip && "lg:order-1")}>
        {visual}
        <ExampleTag className="absolute top-4 right-4" />
      </div>
    </div>
  );
}

function Audience({ tint, title, line, points }: { tint: string; title: string; line: string; points: string[] }) {
  return (
    <div className={cn("rounded-[28px] p-7 sm:p-9", tint)}>
      <h3 className="font-display text-3xl font-semibold tracking-[-0.02em]">{title}</h3>
      <p className="mt-1 text-lg font-semibold">{line}</p>
      <ul className="mt-6 space-y-3">
        {points.map((p) => (
          <li key={p} className="flex items-start gap-2.5">
            <span className="bg-foreground text-background mt-0.5 grid size-5 shrink-0 place-items-center rounded-full">
              <Check className="size-3.5" strokeWidth={3} />
            </span>
            {p}
          </li>
        ))}
      </ul>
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

