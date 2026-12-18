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
      <dl className="bg-background rounded-[18px] px-5">
        {[
          ["Email", <a key="e" href={`mailto:${CONTACT_EMAIL}`} className="break-all">{CONTACT_EMAIL}</a>],
          ["Business", LEGAL_ENTITY],
          ["Address", LEGAL_ADDRESS],
        ].map(([k, v], i) => (
          <div key={String(k)} className={`grid gap-1 py-4 sm:grid-cols-[8rem_1fr] ${i > 0 ? "border-t-[1.5px] border-dashed" : ""}`}>
            <dt className="text-muted-foreground font-semibold">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
    </LegalPage>
  );
}
