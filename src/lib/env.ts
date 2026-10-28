// Which optional integrations are configured. Every feature that needs a key
// checks here, so a missing key hides the feature instead of breaking a page.

import "server-only";

export const features = {
  supabase: () =>
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  /** S3-compatible object storage (Backblaze B2, Cloudflare R2, AWS S3). Wins over Supabase Storage when set. */
  s3: () =>
    Boolean(
      process.env.S3_ENDPOINT &&
        process.env.S3_BUCKET &&
        process.env.S3_ACCESS_KEY_ID &&
        process.env.S3_SECRET_ACCESS_KEY,
    ),
  supabaseStorage: () =>
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
  /** Deal file attachments work when either storage is set up. */
  storage: () => features.s3() || features.supabaseStorage(),
  email: () => Boolean(process.env.RESEND_API_KEY),
  billing: () =>
    Boolean(
      process.env.RAZORPAY_KEY_ID &&
        process.env.RAZORPAY_KEY_SECRET &&
        (process.env.RAZORPAY_PLAN_MONTHLY || process.env.RAZORPAY_PLAN_YEARLY),
    ),
  ai: () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN),
  googleAuth: () => process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1",
  turnstile: () =>
    Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY),
};

/**
 * The local dev login (no Supabase). Never in production, unless explicitly
 * forced for a localhost smoke test of a production build.
 */
export function devAuthEnabled(): boolean {
  if (features.supabase()) return false;
  if (process.env.NODE_ENV !== "production") return true;
  return (
    process.env.UNSAFE_DEV_AUTH === "1" &&
    (process.env.APP_URL ?? "").startsWith("http://localhost")
  );
}

/** Emails (comma-separated) allowed into /admin. */
export function platformAdmins(): string[] {
  return (process.env.PLATFORM_ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}
