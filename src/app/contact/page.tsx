import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { APP_NAME, CONTACT_EMAIL, LEGAL_ADDRESS, LEGAL_ENTITY } from "@/lib/brand";

export const metadata: Metadata = { title: "Contact", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <LegalPage title="Contact" updated="25 October 2026">
      <p>
        Questions about {APP_NAME}, billing, your data or a feature you&apos;d like? Write to us and a person will reply, usually within
        one working day.
      </p>
      <dl className="bg-card margin-rule divide-y rounded-2xl border">
        {[
          ["Email", <a key="e" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>],
          ["Business", LEGAL_ENTITY],
          ["Address", LEGAL_ADDRESS],
        ].map(([k, v]) => (
          <div key={String(k)} className="grid gap-1 py-4 pr-5 pl-10 sm:grid-cols-[8rem_1fr]">
            <dt className="text-muted-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </LegalPage>
  );
}
