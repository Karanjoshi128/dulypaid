import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/marketing/legal-page";
import { APP_NAME, CONTACT_EMAIL, LEGAL_ENTITY } from "@/lib/brand";

export const metadata: Metadata = { title: "Terms of service", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  const jurisdiction = process.env.NEXT_PUBLIC_LEGAL_JURISDICTION || "India";
  return (
    <LegalPage title="Terms of service" updated="25 October 2026">
      <p>
        These terms are an agreement between you and {LEGAL_ENTITY} for the use of {APP_NAME}. By creating an account you accept
        them.
      </p>

      <h2>The service</h2>
      <p>
        {APP_NAME} helps creators and their teams record brand deals, calculate fees and taxes, issue invoices, track payments,
        TDS and filing deadlines, manage affiliate links and publish a media kit.
      </p>

      <h2>Not tax, legal or financial advice</h2>
      <p>
        {APP_NAME} performs calculations and shows dates using standard rules and the settings you choose. Laws, rates and due
        dates change, and your situation may differ. You are responsible for the accuracy of the invoices you issue and the
        returns you file. Consult a qualified chartered accountant before relying on any figure or date.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Keep access to your email secure: sign-in codes are sent there.</li>
        <li>You are responsible for what your invited team members do in your workspace.</li>
        <li>The data you enter is yours. You grant us the permission needed to store and process it to run the service.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>
        Don&apos;t use {APP_NAME} for anything unlawful, to issue fake or misleading invoices, to send spam, to impersonate
        others, or to attack or overload the service. We may suspend accounts that do.
      </p>

      <h2>Plans and payment</h2>
      <ul>
        <li>The Free plan has the limits shown on the pricing page. Pro is billed monthly or yearly in advance through Razorpay.</li>
        <li>Prices exclude GST, which is added where applicable.</li>
        <li>Subscriptions renew automatically until cancelled. Cancelling stops the next renewal; Pro stays active until the end of the paid period.</li>
        <li>
          Refunds are covered by our <Link href="/refunds">refund and cancellation policy</Link>.
        </li>
        <li>We will give at least 30 days&apos; notice of a price change for existing subscribers.</li>
      </ul>

      <h2>Availability</h2>
      <p>
        We work to keep {APP_NAME} available and your data safe, but the service is provided &ldquo;as is&rdquo;. Reminders and
        emails depend on third-party providers and may occasionally be delayed.
      </p>

      <h2>Liability</h2>
      <p>
        To the extent the law allows, our total liability for any claim is limited to the fees you paid us in the 12 months before
        it arose, and we are not liable for indirect losses such as lost profits, penalties or interest charged by authorities.
      </p>

      <h2>Ending the agreement</h2>
      <p>
        You can export your data and delete your workspace at any time. We may end the service with 30 days&apos; notice, during
        which you can export your data.
      </p>

      <h2>Governing law</h2>
      <p>These terms are governed by the laws of India. Courts in {jurisdiction} have jurisdiction.</p>

      <h2>Contact</h2>
      <p>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
    </LegalPage>
  );
}
