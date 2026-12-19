import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { HeaderFrame } from "@/components/marketing/header-frame";
import { APP_NAME, APP_SLOGAN, CONTACT_EMAIL, LEGAL_ENTITY } from "@/lib/brand";

const NAV = [
  { href: "/#how", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <HeaderFrame>
      <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-8 px-5 sm:px-8 lg:h-[4.5rem] xl:px-[4.5rem]">
        <Link href="/" aria-label={`${APP_NAME} home`} className="shrink-0 rounded-lg">
          <Logo size={30} />
        </Link>
        <nav aria-label="Site" className="text-muted-foreground hidden items-center gap-8 text-[0.9375rem] font-semibold md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-foreground rounded-md transition-colors">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <ThemeToggle className="hidden sm:grid" />
          {signedIn ? (
            <Button render={<Link href="/dashboard" />} size="sm">
              Open dashboard
            </Button>
          ) : (
            <>
              <Link
                href="/login"
                className="hover:text-brand-ink rounded-md px-1 text-[0.9375rem] font-semibold transition-colors"
              >
                Log in
              </Link>
              <Button render={<Link href="/login" />} size="sm" className="pop-press shadow-pop-sm">
                Start free
              </Button>
            </>
          )}
        </div>
      </div>
    </HeaderFrame>
  );
}

const FOOTER: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/#how", label: "How it works" },
      { href: "/#features", label: "Features" },
      { href: "/#calculator", label: "Deal calculator" },
      { href: "/c/aanya-demo", label: "Sample media kit" },
      { href: "/#pricing", label: "Pricing" },
      { href: "/#faq", label: "FAQ" },
      { href: "/login", label: "Log in" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "/refunds", label: "Refunds and cancellation" },
      { href: "/contact", label: "Contact" },
    ],
  },
];

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-canvas">
      <div className="mx-auto grid max-w-[90rem] grid-cols-2 gap-x-6 gap-y-10 px-5 pt-14 pb-10 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr] xl:px-[4.5rem]">
        <div className="col-span-2 space-y-4 md:col-span-1">
          <Logo size={30} />
          <p className="font-display max-w-sm text-2xl leading-tight font-semibold tracking-[-0.02em]">
            {APP_SLOGAN.replace(/paid\.$/, "")}
            <em className="text-brand-ink italic">paid.</em>
          </p>
          <p className="text-muted-foreground max-w-sm text-sm leading-relaxed">
            The back office for Indian creators: brand deals, GST invoices, payment reminders, TDS, tax deadlines,
            affiliate links and a media kit, in one place.
          </p>
        </div>
        {FOOTER.map((col) => (
          <div key={col.title}>
            <h2 className="label-caps mb-4">{col.title}</h2>
            <ul className="space-y-2.5 text-sm font-medium">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-brand-ink rounded-sm transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="text-muted-foreground mx-auto max-w-[90rem] px-5 pb-5 text-xs leading-relaxed sm:px-8 xl:px-[4.5rem]">
        {APP_NAME} is not a bank, payment app or tax adviser. Brands pay you directly; we never hold your money. Tax
        figures are the standard arithmetic for your records; confirm anything unusual with your CA.
      </p>
      <div className="text-muted-foreground mx-auto flex max-w-[90rem] flex-wrap justify-between gap-3 border-t-[1.5px] px-5 py-5 text-xs sm:px-8 xl:px-[4.5rem]">
        <span>
          © {year} {LEGAL_ENTITY}
        </span>
        <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-foreground rounded-sm">
          {CONTACT_EMAIL}
        </a>
      </div>
    </footer>
  );
}
