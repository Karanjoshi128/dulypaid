
// Product identity in one place. Rename the product here.

export const APP_NAME = "Dulypaid";
/** The wordmark is set in two parts, "duly" upright and "paid" in italic, like the headlines. */
export const WORDMARK = ["duly", "paid"] as const;
export const APP_DOMAIN = "dulypaid.in";
export const APP_TAGLINE = "The business back-office for creators";
export const APP_SLOGAN = "Every deal, duly paid.";
export const APP_DESCRIPTION =
  "Dulypaid keeps a creator's brand deals, GST invoices, payments, TDS and tax deadlines in one ledger, and reminds you before anything slips.";

/**
 * The mark on a 32×32 tile: an ink lowercase "d" on hot pink, standing on a double
 * rule, the line a ledger draws under a total once it's settled. Shared by the
 * logo component, the favicon routes and the share images so they never drift.
 */
export const MARK = {
  tile: "#ff4f8b",
  ink: "#25170e",
  bowl: { cx: 15.6, cy: 14.4, r: 5.4 },
  stem: "M21 5.6V19.8",
  rule: "M8.75 24H22.45M8.75 27.3H22.45",
  stroke: 2.9,
  ruleStroke: 1.9,
} as const;

/** Public base URL, no trailing slash. */
export function appUrl(): string {
  return (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** Shown on the contact and legal pages. Set NEXT_PUBLIC_CONTACT_EMAIL before launch. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || `support@${APP_DOMAIN}`;

/** The legal entity that sells the subscription (legal pages, Razorpay). */
export const LEGAL_ENTITY = process.env.NEXT_PUBLIC_LEGAL_ENTITY || `${APP_NAME} (operator name not set)`;
export const LEGAL_ADDRESS = process.env.NEXT_PUBLIC_LEGAL_ADDRESS || "India";
export const GRIEVANCE_OFFICER = process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER || LEGAL_ENTITY;

/** From-address for transactional email, e.g. "Dulypaid <hello@dulypaid.in>". */
export function emailFrom(): string {
  return process.env.EMAIL_FROM || `${APP_NAME} <onboarding@resend.dev>`;
}
