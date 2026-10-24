import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { APP_NAME, CONTACT_EMAIL, LEGAL_ENTITY } from "@/lib/brand";

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="bg-background/80 supports-backdrop-filter:bg-background/70 sticky top-0 z-40 border-b backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8">
        <Link href="/" aria-label={`${APP_NAME} home`}>
          <Logo size={26} />
        </Link>
        <nav aria-label="Site" className="text-muted-foreground hidden items-center gap-6 text-sm md:flex">
          <Link href="/#features" className="hover:text-foreground transition-colors">
            Features
          </Link>
          <Link href="/#india" className="hover:text-foreground transition-colors">
            Tax rules
          </Link>
          <Link href="/#pricing" className="hover:text-foreground transition-colors">
            Pricing
          </Link>
          <Link href="/#faq" className="hover:text-foreground transition-colors">
            FAQ
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle className="hidden sm:grid" />
          {signedIn ? (
            <Button render={<Link href="/dashboard" />}>Open dashboard</Button>
          ) : (
            <>
              <Button render={<Link href="/login" />} variant="ghost" className="hidden sm:inline-flex">
                Sign in
              </Button>
              <Button render={<Link href="/login" />}>Start free</Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo size={26} />
          <p className="text-muted-foreground max-w-sm text-sm leading-relaxed">
            The business back-office for Indian creators: brand deals, GST invoices, payments, TDS, tax deadlines,
            affiliates and a media kit, in one ledger.
          </p>
        </div>
        <div>
          <div className="label-caps mb-3">Product</div>
          <ul className="text-muted-foreground space-y-2 text-sm">
            <li>
              <Link href="/#features" className="hover:text-foreground">
                Features
              </Link>
            </li>
            <li>
              <Link href="/#pricing" className="hover:text-foreground">
                Pricing
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-foreground">
                Sign in
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <div className="label-caps mb-3">Company</div>
          <ul className="text-muted-foreground space-y-2 text-sm">
            <li>
              <Link href="/privacy" className="hover:text-foreground">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-foreground">
                Terms of service
              </Link>
            </li>
            <li>
              <Link href="/refunds" className="hover:text-foreground">
                Refunds and cancellation
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-foreground">
                Contact
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="text-muted-foreground mx-auto flex max-w-7xl flex-wrap justify-between gap-3 border-t px-5 py-5 text-xs sm:px-8">
        <span>
          © {year} {LEGAL_ENTITY}
        </span>
        <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-foreground">
          {CONTACT_EMAIL}
        </a>
      </div>
    </footer>
  );
}
