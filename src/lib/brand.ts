// Product identity in one place. Rename the product here.

export const APP_NAME = "Bahi";
export const APP_TAGLINE = "The business back-office for creators";
export const APP_DESCRIPTION =
  "Bahi keeps a creator's brand deals, GST invoices, payments, TDS and tax deadlines in one ledger, and reminds you before anything slips.";

/** Public base URL, no trailing slash. */
export function appUrl(): string {
  return (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** Shown on the contact and legal pages. Set NEXT_PUBLIC_CONTACT_EMAIL before launch. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "support@example.com";

/** The legal entity that sells the subscription (legal pages, Razorpay). */
export const LEGAL_ENTITY = process.env.NEXT_PUBLIC_LEGAL_ENTITY || `${APP_NAME} (operator name not set)`;
export const LEGAL_ADDRESS = process.env.NEXT_PUBLIC_LEGAL_ADDRESS || "India";
export const GRIEVANCE_OFFICER = process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER || LEGAL_ENTITY;

/** From-address for transactional email, e.g. "Bahi <reminders@yourdomain.com>". */
export function emailFrom(): string {
  return process.env.EMAIL_FROM || `${APP_NAME} <onboarding@resend.dev>`;
}
