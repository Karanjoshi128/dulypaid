import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { LedgerSpecimen } from "@/components/marketing/ledger-specimen";

/**
 * Split layout for sign-in and onboarding: a dark ledger "stage" on the left
 * (desktop only), the form on the right.
 */
export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="bg-background grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="dark grain relative hidden flex-col justify-between overflow-hidden bg-[#0d0c0a] p-10 text-[#efebe3] lg:flex xl:p-14">
        <div
          aria-hidden
          className="bg-ruled pointer-events-none absolute inset-0 mask-[radial-gradient(ellipse_at_30%_40%,black,transparent_75%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-48 -left-40 size-144 rounded-full bg-[#d9472b]/20 blur-[120px]"
        />
        <Link href="/" aria-label="Home" className="relative w-fit">
          <Logo size={30} />
        </Link>

        <div className="relative max-w-xl">
          <h2 className="headline text-5xl xl:text-6xl">
            Every rupee of every deal, <em>accounted for.</em>
          </h2>
          <p className="mt-5 max-w-md text-[0.9375rem] leading-relaxed text-white/55">
            Agency fee, TDS, GST and the 45-day wait, worked out before the
            brand pays. Then a reminder the day it doesn&apos;t.
          </p>
          <LedgerSpecimen className="mt-10 max-w-md" />
        </div>

        <p className="relative text-xs text-white/40">
          Built for Indian creators and the managers who run their deals.
        </p>
      </aside>

      <section className="relative flex flex-col px-5 py-6 sm:px-10 sm:py-8">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Home" className="lg:invisible">
            <Logo size={26} />
          </Link>
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground -my-2 py-2 text-sm transition-colors"
          >
            What is this?
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <div className="label-caps flex items-center gap-2">{eyebrow}</div>
          <h1 className="headline mt-3 text-[2.5rem] sm:text-[2.75rem]">{title}</h1>
          <p className="text-muted-foreground mt-3 text-[0.9375rem] leading-relaxed">{description}</p>
          <div className="mt-9">{children}</div>
        </div>

        {footer && <div className="text-muted-foreground text-center text-xs">{footer}</div>}
      </section>
    </main>
  );
}
