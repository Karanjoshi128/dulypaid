# Going live with Bahi

Everything is built. Going live is about an hour of clicking through dashboards. Do the steps in
order: each one hands a value to the next.

| # | Step | Cost | Time |
| --- | --- | --- | --- |
| 1 | Domain | ~₹800/yr | 5 min |
| 2 | Supabase (database + sign-in + files) | Free | 15 min |
| 3 | Resend (email) | Free | 15 min |
| 4 | Vercel (hosting + daily job) | Free to start | 10 min |
| 5 | Razorpay (subscriptions), when you're ready to charge | 2% per payment | 30 min + KYC |
| 6 | Optional: AI brief import, Google sign-in, Turnstile | Free tiers | 10 min each |

> **Vercel Hobby is for non-commercial use.** It's fine while you test and onboard creators for free.
> Before you take your first payment, upgrade the project to Vercel Pro ($20/month).

---

## 1. Domain

Buy a domain (e.g. on Cloudflare Registrar, GoDaddy or Hostinger). This guide uses `yourdomain.com`.

## 2. Supabase

1. Create a project at [supabase.com](https://supabase.com). Region: **Mumbai (ap-south-1)**. Save the database password.
2. **Database URLs.** Project → **Connect** → **ORMs** → **Prisma**. Copy both strings into `.env.local`, and
   **add `&schema=app`** (or `?schema=app` if the URL has no `?` yet) to each:
   - `DATABASE_URL` is the **transaction pooler** one (port 6543). Keep `pgbouncer=true`, and add `&connection_limit=1`.
   - `DIRECT_URL` is the **session pooler** one (port 5432).
3. **API keys.** Project Settings → **API Keys**:
   - `NEXT_PUBLIC_SUPABASE_URL` is the project URL.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` is the **anon / publishable** key.
   - `SUPABASE_SERVICE_ROLE_KEY` is the **service_role / secret** key. Keep it secret: server only.
4. **Create the tables.** On your machine, in the project folder:
   ```bash
   pnpm install
   pnpm db:push
   ```
   The tables go into a schema called `app`. Supabase's public REST API only exposes `public`,
   so the anon key can't read them. **Never add `app` to "Exposed schemas"** in Supabase.
5. **Auth → URL Configuration.**
   - Site URL: `https://yourdomain.com`
   - Redirect URLs: `https://yourdomain.com/auth/callback`, `http://localhost:3000/auth/callback`
6. **Auth → Email Templates → Magic Link.** Sign-in uses a **6-digit code**, not a link, because mail scanners
   burn single-use links. Replace the template body with:
   ```html
   <h2>Your sign-in code</h2>
   <p>Enter this code to sign in to Bahi:</p>
   <p style="font-size:28px;letter-spacing:6px;font-weight:bold">{{ .Token }}</p>
   <p>It expires in 1 hour. If you didn't ask for it, ignore this email.</p>
   ```
   Do the same for the **Confirm signup** template, which new users receive.
7. **Auth → Providers → Email:** make sure Email is enabled. OTP length 6 is the default.
8. File storage needs no setup: the private bucket `bahi-files` is created on the first upload.

## 3. Resend (email)

Supabase's built-in email is limited to **2 emails an hour**, so this step is required for real users.

1. Sign up at [resend.com](https://resend.com) → **Domains** → add `yourdomain.com` and add the DNS records it
   shows (at your registrar). Wait for "Verified".
2. **API Keys** → create one with "Sending access". Put it in `RESEND_API_KEY`.
3. `EMAIL_FROM="Bahi <hello@yourdomain.com>"` (any address on the verified domain).
4. **Send Supabase's sign-in codes through Resend**, using either option:
   - **Easiest:** Resend → **Integrations** → **Supabase** → connect your project.
   - **Manual:** Supabase → Project Settings → Authentication → **SMTP Settings** → enable custom SMTP:
     host `smtp.resend.com`, port `465`, user `resend`, password = your Resend API key,
     sender `hello@yourdomain.com`, name `Bahi`. Then raise the email rate limit
     (Authentication → Rate Limits) to around 100 per hour.

Free tier: 3,000 emails a month, 100 a day. That covers about 80 daily digests. Upgrade Resend ($20/month) when you outgrow it.

## 4. Vercel

1. Push this folder to a new **private** GitHub repo:
   ```bash
   git remote add origin https://github.com/<you>/bahi.git
   git push -u origin main
   ```
2. [vercel.com](https://vercel.com) → **Add New → Project** → import the repo. The framework is detected as Next.js.
3. **Environment Variables:** add every non-empty line from `.env.local`, with
   `APP_URL=https://yourdomain.com` and `EMAIL_FROM` on your domain. `CRON_SECRET` is already generated
   in `.env.local`; use the same value.
4. **Deploy.** Then Project → Settings → **Domains** → add `yourdomain.com` and follow the DNS instructions.
5. The daily job (`vercel.json`) runs at 08:00 IST: reminders, digests, and a keep-alive that stops the
   free Supabase project from pausing. Check it under Project → **Cron Jobs**.
6. Sign in at `https://yourdomain.com/login` with the email in `PLATFORM_ADMIN_EMAILS`. `/admin` shows every
   workspace and lets you give creators free Pro (handy for your first users).

## 5. Razorpay (when you're ready to charge)

Until these keys exist, everyone gets every feature ("early access"). Nothing breaks.

1. Sign up at [razorpay.com](https://razorpay.com) and complete **business KYC** (your Udyam registration helps).
   Razorpay checks that your site has Privacy, Terms, Refunds and Contact pages: they're at `/privacy`,
   `/terms`, `/refunds`, `/contact`. Fill the `NEXT_PUBLIC_LEGAL_*` and `NEXT_PUBLIC_CONTACT_EMAIL` values first.
2. Dashboard → **Subscriptions → Plans** → create two plans:
   - Monthly: ₹299 (or your price), period monthly, interval 1. Copy the plan id into `RAZORPAY_PLAN_MONTHLY`.
   - Yearly: ₹2,999, period yearly, interval 1. Copy the id into `RAZORPAY_PLAN_YEARLY`.

   Prices shown in the app live in `src/lib/plans.ts`. Keep them in line with the plans.
3. **Account & Settings → API Keys** → generate. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
4. **Webhooks** → add `https://yourdomain.com/api/billing/webhook`, set a secret (any long random string) and
   select the events `subscription.activated`, `subscription.charged`, `subscription.pending`,
   `subscription.halted`, `subscription.cancelled`, `subscription.completed` and `subscription.updated`.
   Put the secret in `RAZORPAY_WEBHOOK_SECRET`.
5. Add the five values in Vercel and redeploy. Test with Razorpay's **test mode** keys first.

## 6. Optional extras

- **AI brief import** ("paste the brand's email"): Vercel → your team → **AI Gateway** → create an API key and
  set `AI_GATEWAY_API_KEY`. On Vercel deployments OIDC also works without a key once AI Gateway is enabled.
  The default model is `google/gemini-3.5-flash-lite` (very cheap). Change it with `AI_MODEL`.
- **Google sign-in:** create an OAuth client in Google Cloud Console (redirect URI
  `https://PROJECTREF.supabase.co/auth/v1/callback`), enable **Google** in Supabase → Auth → Providers, then set
  `NEXT_PUBLIC_AUTH_GOOGLE=1`.
- **Cloudflare Turnstile** (bot check on media-kit inquiries): create a widget for your domain and set
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. A honeypot and rate limits are already on without it.

## A demo workspace for sales calls

```bash
SEED_EMAIL=you@yourdomain.com SEED_HANDLE=aanya-demo pnpm db:seed
```
This creates "Aanya Kapoor", a fictional creator with a realistic year of deals, invoices, an overdue payment,
GST filings, affiliate links and a public media kit at `/c/aanya-demo`. Sign in as that email and switch to
the workspace from the top bar. Re-running it resets the demo.

## Everyday commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run locally at http://localhost:3000 |
| `pnpm check` | Typecheck, lint, unit tests |
| `pnpm build` | Production build |
| `pnpm db:push` | Apply `prisma/schema.prisma` to the database |
| `pnpm db:studio` | Browse the database |

**Schema changes:** run `pnpm db:push` against production *before* deploying code that uses the new fields.
