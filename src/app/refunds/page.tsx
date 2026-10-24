import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { APP_NAME, CONTACT_EMAIL } from "@/lib/brand";

export const metadata: Metadata = { title: "Refunds and cancellation", alternates: { canonical: "/refunds" } };

export default function RefundsPage() {
  return (
    <LegalPage title="Refunds, cancellation and delivery" updated="25 October 2026">
      <h2>Cancellation</h2>
      <p>
        Cancel your Pro subscription any time from Settings → Billing. No more charges are made after the current period, and Pro
        features stay on until it ends. Your data is not deleted when you cancel.
      </p>

      <h2>Refunds</h2>
      <ul>
        <li>If you were charged twice, or charged after cancelling, we refund the extra charge in full.</li>
        <li>
          If you upgrade and the service doesn&apos;t work for you, ask within 7 days of your first payment and we&apos;ll refund it.
        </li>
        <li>Otherwise, payments for a period that has started are not refunded.</li>
      </ul>
      <p>
        Approved refunds go back to the original payment method through Razorpay, usually within 5 to 7 working days. To request one,
        email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from your account email.
      </p>

      <h2>Delivery</h2>
      <p>
        {APP_NAME} is an online software service. There is nothing to ship: access to Pro features is activated on your account as
        soon as the payment is confirmed, usually within a minute.
      </p>
    </LegalPage>
  );
}
