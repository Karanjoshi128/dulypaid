import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  const signedIn = false;
  return (
    <div className="bg-background min-h-dvh overflow-x-clip">
      <SiteHeader signedIn={signedIn} />
      <main className="mx-auto max-w-3xl px-5 pt-10 pb-20 sm:px-8 sm:pt-16 sm:pb-28">
        <p className="inline-flex items-center rounded-full bg-[#ffe1ec] px-3 py-1 text-xs font-bold text-[#b0124f] dark:bg-[#3a1626] dark:text-[#ffb3cd]">
          Last updated {updated}
        </p>
        <h1 className="headline mt-4 text-[2.75rem] sm:text-6xl">{title}</h1>
        <div className="bg-card mt-10 space-y-6 rounded-[22px] border-[1.5px] p-6 text-[0.9375rem] leading-relaxed sm:p-10 [&_a]:font-semibold [&_a]:underline [&_a]:decoration-brand [&_a]:decoration-2 [&_a]:underline-offset-[3px] [&_a:hover]:decoration-foreground [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:leading-tight [&_h2]:font-semibold [&_h2]:tracking-[-0.015em] [&_h2:first-child]:mt-0 [&_li]:ml-5 [&_li]:list-disc [&_li]:marker:text-brand [&_strong]:font-bold [&_ul]:space-y-1.5">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
