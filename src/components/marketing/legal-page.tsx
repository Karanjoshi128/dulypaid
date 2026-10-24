import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";
import { getAuthEmail } from "@/lib/auth";

export async function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  const signedIn = Boolean(await getAuthEmail());
  return (
    <div className="bg-background min-h-dvh">
      <SiteHeader signedIn={signedIn} />
      <main className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="label-caps">Last updated {updated}</div>
        <h1 className="headline mt-3 text-4xl sm:text-5xl">{title}</h1>
        <div className="prose-legal mt-10 space-y-6 text-[0.9375rem] leading-relaxed [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mt-10 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
