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
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";
import { DealCalculator } from "@/components/marketing/deal-calculator";
import { Spotlight } from "@/components/fx/spotlight";
import { getAuthEmail } from "@/lib/auth";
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
    "No. Brands pay you directly as they do today. Bahi tracks what's owed, what arrived and what's late.",
  ],
];

export default async function HomePage() {
  const signedIn = Boolean(await getAuthEmail());
  const primary = signedIn ? { href: "/dashboard", label: "Open your dashboard" } : { href: "/login", label: "Start free" };
  const billingLive = features.billing();

  return (
    <div className="bg-background text-foreground min-h-dvh overflow-x-clip">
      <SiteHeader signedIn={signedIn} />
      <main>
        {/* Hero */}
        <section className="grain relative isolate">
          <div aria-hidden className="bg-ruled pointer-events-none absolute inset-0 -z-10 mask-[radial-gradient(ellipse_80%_70%_at_30%_0%,black,transparent)]" />
          <div
            aria-hidden
            className="pointer-events-none absolute -top-48 left-[60%] -z-10 h-[40rem] w-[56rem] -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--brand)_14%,transparent),transparent_65%)] blur-2xl"
          />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pt-12 pb-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-20 lg:pb-28">
            <div>
              <span className="bg-card text-muted-foreground animate-rise inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1.5 text-xs shadow-[0_0_0_1px_var(--border)]">
                <span className="bg-brand/12 text-brand-ink rounded-full px-2 py-0.5 font-mono text-[0.625rem] font-semibold tracking-wider uppercase">India</span>
                For creators and the managers who run their deals
              </span>
              <h1 className="headline animate-rise mt-7 text-[2.9rem] sm:text-6xl lg:text-[4.4rem]" style={{ animationDelay: "60ms" }}>
                Your brand deals, payments and taxes, in <em>one ledger.</em>
              </h1>
              <p className="text-muted-foreground animate-rise mt-6 max-w-xl text-lg leading-relaxed text-pretty" style={{ animationDelay: "120ms" }}>
                A ₹1 lakh deal is ₹72,000 after your manager and TDS, ₹86,400 in the bank, and ₹14,400 of GST that was never
                yours. {APP_NAME} works all of it out, raises the invoice, and reminds you before the 45-day wait turns into 60.
              </p>
              <div className="animate-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "180ms" }}>
                <Button render={<Link href={primary.href} />} size="xl" className="group">
                  {primary.label}
                  <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
                </Button>
                <Button render={<a href="#features" />} size="xl" variant="outline">
                  See what it does
                </Button>
              </div>
              <ul className="text-muted-foreground animate-rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm" style={{ animationDelay: "240ms" }}>
                {["Free plan, no card", "GST and TDS built in", "Works on your phone"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <Check className="text-paid size-4" /> {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="animate-rise" style={{ animationDelay: "160ms" }}>
              <DealCalculator />
              <p className="text-muted-foreground mt-3 text-center text-xs">Change the numbers. This is the same math every deal in {APP_NAME} runs.</p>
            </div>
          </div>
        </section>

        {/* The problem, in the creator's words */}
        <section className="border-y">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-3 lg:py-20">
            {[
              ["45 days", "is the standard brand payment cycle, from go-live. Most creators find out it's late by checking their bank."],
              ["3 deductions", "between the deal value and your account: the agency fee, TDS, and GST that you collect for the government."],
              ["11th, 20th, 15th", "GSTR-1, GSTR-3B and advance tax. Miss one and the late fees outlast the brand deal."],
            ].map(([big, body]) => (
              <div key={big}>
                <div className="headline text-5xl">{big}</div>
                <p className="text-muted-foreground mt-3 max-w-sm leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 lg:py-28">
          <div className="max-w-2xl">
            <div className="label-caps flex items-center gap-2">
              <span className="bg-brand size-1.5 rounded-full" /> What it does
            </div>
            <h2 className="headline mt-4 text-4xl sm:text-5xl">
              The back office a creator business <em>needs.</em>
            </h2>
            <p className="text-muted-foreground mt-5 text-lg leading-relaxed">
              Not a spreadsheet, not a generic invoicing app. Built around how brand deals, managers and Indian tax actually work.
            </p>
          </div>
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <Spotlight key={f.title} className="rounded-2xl" color="var(--brand)">
                <div className="bg-card h-full rounded-2xl border p-6">
                  <span className="bg-muted grid size-10 place-items-center rounded-xl">
                    <f.icon className="size-5" />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight">{f.title}</h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{f.body}</p>
                </div>
              </Spotlight>
            ))}
          </div>
        </section>

        {/* Digest preview */}
        <section className="bg-foreground text-background dark:bg-card dark:text-foreground">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-24">
            <div>
              <div className="label-caps text-background/55! dark:text-muted-foreground!">The morning email</div>
              <h2 className="headline mt-4 text-4xl sm:text-5xl">
                Nothing slips <em>through.</em>
              </h2>
              <p className="text-background/65 dark:text-muted-foreground mt-5 max-w-lg text-lg leading-relaxed">
                Every morning at 8, one email with what needs you: who owes you, what&apos;s due this week, which draft
                is late and which return is coming. On quiet days, nothing.
              </p>
            </div>
            <div className="bg-background text-foreground rounded-3xl border p-5 shadow-2xl sm:p-6">
              <div className="flex items-center gap-2">
                <span className="bg-brand size-4 rounded" />
                <span className="font-serif text-lg italic">{APP_NAME.toLowerCase()}</span>
                <span className="text-muted-foreground ml-auto text-xs">8:02 am</span>
              </div>
              <div className="mt-3 text-sm font-medium">6 reminders, 1 overdue</div>
              <ul className="mt-3 divide-y text-sm">
                {[
                  ["Glowkind", "Payment overdue by 12 days", "₹94,400 outstanding · MSME interest so far ₹519", "text-late-ink"],
                  ["Northpeak Audio", "Payment due in 5 days", "₹56,640 expected · due 30 Oct", "text-due-ink"],
                  ["Zeno Fitness", "Draft submission due in 3 days", "1 Reel · due 28 Oct", "text-foreground"],
                  ["Masala Box", "Content is live. Raise the invoice", "Everything went live 19 Oct", "text-due-ink"],
                  ["GSTR-1 for Oct", "Due in 18 days", "11 Nov · mark it filed once done", "text-tax-ink"],
                ].map(([s, t, d, tone]) => (
                  <li key={s} className="py-2.5">
                    <span className="font-semibold">{s}</span> <span className={tone}>· {t}</span>
                    <div className="text-muted-foreground text-xs">{d}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* India */}
        <section id="india" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <div className="label-caps flex items-center gap-2">
                <span className="bg-brand size-1.5 rounded-full" /> Indian tax, built in
              </div>
              <h2 className="headline mt-4 text-4xl sm:text-5xl">
                Updated for the <em>new Income-tax Act.</em>
              </h2>
              <p className="text-muted-foreground mt-5 text-lg leading-relaxed">
                From 1 April 2026 the Income-tax Act 2025 renamed the sections brands quote at you. {APP_NAME} speaks both
                the old names and the new ones.
              </p>
            </div>
            <dl className="bg-card margin-rule divide-y rounded-2xl border">
              {INDIA.map(([k, v]) => (
                <div key={k} className="grid gap-1 py-4 pr-5 pl-10 sm:grid-cols-[12rem_1fr] sm:gap-4">
                  <dt className="font-medium">{k}</dt>
                  <dd className="text-muted-foreground text-sm leading-relaxed">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-t">
          <div className="mx-auto max-w-5xl scroll-mt-20 px-5 py-20 sm:px-8 lg:py-28">
            <div className="text-center">
              <div className="label-caps">Pricing</div>
              <h2 className="headline mt-4 text-4xl sm:text-5xl">
                Less than one late fee, <em>a month.</em>
              </h2>
              {!billingLive && <p className="text-muted-foreground mt-4">Everything is free while {APP_NAME} is in early access.</p>}
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-2">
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
        <section id="faq" className="border-t">
          <div className="mx-auto max-w-3xl scroll-mt-20 px-5 py-20 sm:px-8">
            <h2 className="headline text-4xl sm:text-5xl">Questions</h2>
            <div className="mt-8 divide-y border-y">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                    {q}
                    <span className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="text-muted-foreground mt-3 leading-relaxed">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-5 py-20 sm:px-8 md:flex-row md:items-end md:justify-between">
            <h2 className="headline max-w-2xl text-4xl sm:text-5xl">
              Put this year&apos;s deals on the books <em>tonight.</em>
            </h2>
            <Button render={<Link href={primary.href} />} size="xl" className="group">
              {primary.label}
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter />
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
}: {
  name: string;
  price: string;
  period: string;
  lines: string[];
  cta: { href: string; label: string };
  featured?: boolean;
}) {
  return (
    <div className={cn("bg-card flex flex-col rounded-3xl border p-7", featured && "border-foreground/40 shadow-[0_30px_60px_-30px_rgb(40_30_10/0.35)]")}>
      <h3 className="text-lg font-semibold">{name}</h3>
      <div className="mt-4">
        <span className="text-4xl font-semibold tracking-tight">{price}</span>
        <span className="text-muted-foreground ml-2 text-sm">{period}</span>
      </div>
      <ul className="mt-6 flex-1 space-y-2.5">
        {lines.map((l) => (
          <li key={l} className="flex items-start gap-2 text-sm">
            <Check className="text-paid mt-0.5 size-4 shrink-0" /> {l}
          </li>
        ))}
      </ul>
      <Button render={<Link href={cta.href} />} variant={featured ? "default" : "outline"} className="mt-7">
        {cta.label}
      </Button>
    </div>
  );
}
