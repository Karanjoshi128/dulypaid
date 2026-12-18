import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { features } from "@/lib/env";
import { s3ProviderName } from "@/lib/storage-keys";
import { APP_NAME, CONTACT_EMAIL, GRIEVANCE_OFFICER, LEGAL_ADDRESS, LEGAL_ENTITY } from "@/lib/brand";

export const metadata: Metadata = { title: "Privacy policy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="25 October 2026">
      <p>
        {LEGAL_ENTITY === APP_NAME ? <>{APP_NAME} (&ldquo;we&rdquo;)</> : <>{APP_NAME} is operated by {LEGAL_ENTITY} (&ldquo;we&rdquo;).</>}{" "}
        {LEGAL_ENTITY === APP_NAME ? "is a product made in India. This policy" : "This policy"} explains what personal data we collect when
        you use {APP_NAME}, why, and the choices you have. It is written to meet the Digital Personal Data Protection Act,
        2023 and the Information Technology Act, 2000.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Account data: your email address and name, used to sign you in and identify you to your team.</li>
        <li>
          Business data you enter: your legal name, PAN, GSTIN, address, bank and UPI details, brands and their contacts,
          deals, invoices, payments, expenses, tax filings, affiliate links and media-kit content.
        </li>
        <li>Files you upload, such as contracts and briefs.</li>
        <li>
          Usage data: sign-in times, and click counts on your tracked links (we count clicks; we do not store the visitor&apos;s IP
          address or identity).
        </li>
        <li>Inquiries brands send through your public media kit: their name, email, company and message.</li>
        <li>Payment data for subscriptions is handled by Razorpay. We never see or store your card or bank credentials.</li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To provide the service: calculations, invoices, reminders, digests and exports.</li>
        <li>To send emails you ask for (invoices and reminders to brands) and service emails (sign-in codes, digests, invites).</li>
        <li>To bill subscriptions, prevent abuse, and keep the service secure.</li>
      </ul>
      <p>We do not sell your data, and we do not use your business data for advertising.</p>

      <h2>Who processes it for us</h2>
      <ul>
        {features.s3() ? (
          <>
            <li>Supabase: database and sign-in.</li>
            <li>{s3ProviderName(process.env.S3_ENDPOINT ?? "")}: storage for files you attach to deals.</li>
          </>
        ) : (
          <li>Supabase: database, sign-in and file storage.</li>
        )}
        <li>Vercel: hosting and scheduled jobs.</li>
        <li>Resend: sending email.</li>
        <li>Razorpay: subscription payments.</li>
        <li>
          An AI model provider, through the Vercel AI Gateway, only when you use &ldquo;paste a brief&rdquo;: the text you paste is
          sent to extract deal fields and is not used by us to train models.
        </li>
      </ul>
      <p>Each processor handles data only on our instructions and under its own security commitments.</p>

      <h2>What&apos;s public</h2>
      <p>
        Nothing, unless you switch on your media kit. Then only the profile, audience stats, rates, brands and links you choose
        are shown. Deal values, invoices and payments are never public.
      </p>

      <h2>Cookies</h2>
      <p>
        We use only essential cookies: your sign-in session, the workspace you last opened, and your light or dark theme. No
        advertising or cross-site tracking cookies.
      </p>

      <h2>Keeping and deleting data</h2>
      <p>
        We keep your data while your account is active. You can export everything (Settings → Data) and delete a workspace at any
        time, which permanently removes its records and files. Invoices you issued may need to be kept by you for eight years
        under GST rules, so export before deleting.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to access, correct or erase your personal data, withdraw consent, and nominate someone to exercise these rights.
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we will respond within 30 days.
      </p>

      <h2>Security</h2>
      <p>
        Data is encrypted in transit, access is limited to your workspace&apos;s members by role, and files are stored privately and
        served through short-lived links.
      </p>

      <h2>Children</h2>
      <p>{APP_NAME} is for people aged 18 and over, or younger creators acting with a parent or guardian who manages the account.</p>

      <h2>Grievance officer</h2>
      <p>
        {GRIEVANCE_OFFICER}, {LEGAL_ADDRESS}. Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>Changes</h2>
      <p>We will post changes here and email account owners about anything material.</p>
    </LegalPage>
  );
}
