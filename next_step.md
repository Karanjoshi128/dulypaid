# Dulypaid: next steps

The domain **`dulypaid.in`** is bought (GoDaddy). This is the order to launch in. Tick items off as you go.
The detailed clicks for step 4 are in [SETUP.md](SETUP.md).

## 1. Rename and logo ✅ done

- [x] "Bahi" renamed to **Dulypaid** across the app, emails, invoice PDFs, legal pages, share images and docs.
- [x] New logo: a lowercase "d" standing on an accounting double rule (the line a ledger draws under a
      settled total), on the vermilion tile. Wordmark: "duly" upright, "paid" in italic.
- [x] `dulypaid.in` set as the default in `.env.example` and SETUP.md.

## 2. Claim the name everywhere else (you, ~15 min)

- [ ] Instagram `@dulypaid` (or `@dulypaid.in`), plus X and a LinkedIn company page.
- [ ] Trademark on [IP India](https://ipindia.gov.in): file in **class 42** (software as a service). About ₹4,500 per
      class with Udyam or startup registration. Several "duly" domains were registered in 2026, so file early.

## 3. Email that can receive replies (you, ~20 min)

Resend only *sends* email. To receive mail at `support@dulypaid.in` and `hello@dulypaid.in`:

- [ ] Create a free **Zoho Mail** account (or Google Workspace) for `dulypaid.in`.
- [ ] Add its MX, SPF and DKIM records in **GoDaddy → DNS**. They don't clash with Resend, which sends from a subdomain.
- [ ] Send a test mail to `support@dulypaid.in` and check it arrives.

## 4. Go live (you click, ~1 hour; follow [SETUP.md](SETUP.md))

1. [ ] **Supabase** (region Mumbai): create the project, copy the database URLs and keys into `.env.local`, run
       `pnpm db:push`, set the auth URLs to `https://dulypaid.in`, and paste the 6-digit-code email template.
2. [ ] **Resend:** add the domain `dulypaid.in`, then add the DNS records it shows in **GoDaddy → DNS**. Connect
       Resend to Supabase so sign-in codes go through it.
3. [ ] **Backblaze B2** (deal files): create a private bucket and an application key, put the four `S3_*` values in
       `.env.local`, then run `node --env-file=.env.local scripts/b2-setup.mjs` once. Steps: SETUP.md, "File storage on
       Backblaze B2". Without it, files go to Supabase Storage.
4. [ ] **Vercel:** push the code to a private GitHub repo, import it, deploy, then add `dulypaid.in` and
       `www.dulypaid.in` under Domains and add the records Vercel shows in **GoDaddy → DNS**.
5. [ ] **Environment variables in Vercel:**
   - `APP_URL=https://dulypaid.in`
   - `EMAIL_FROM="Dulypaid <hello@dulypaid.in>"`
   - `CRON_SECRET`: already generated in `.env.local`
   - `PLATFORM_ADMIN_EMAILS`: your email
   - `NEXT_PUBLIC_CONTACT_EMAIL=support@dulypaid.in`
   - the four `S3_*` values for B2
   - `NEXT_PUBLIC_LEGAL_ENTITY`, `NEXT_PUBLIC_LEGAL_ADDRESS`, `NEXT_PUBLIC_GRIEVANCE_OFFICER`,
     `NEXT_PUBLIC_LEGAL_JURISDICTION`: shown on the legal pages; Razorpay checks them during KYC.

## 5. Before you charge anyone

- [ ] **Razorpay:** finish business KYC, create the plans (₹299 a month, ₹2,999 a year), and add the webhook
      `https://dulypaid.in/api/billing/webhook`. Until then everyone gets every feature as "early access".
- [ ] **Vercel Pro** ($20 a month). The free Hobby plan doesn't allow commercial use.

## 6. Launch checks (Claude)

- [ ] Run the Playwright audits in `scripts/qa/` against `https://dulypaid.in`.
- [ ] Sign in with a real email code, send yourself a test invoice email, and check the morning digest.
- [ ] Create the demo workspace for sales calls: `SEED_EMAIL=you@dulypaid.in pnpm db:seed`.

## Domain housekeeping

- [ ] **GoDaddy auto-renew off.** The ₹99 was the first year only; GoDaddy renews `.in` at roughly ₹899–1,240.
- [ ] **About a month before it expires, transfer `dulypaid.in` to Porkbun (₹746/yr) or Spaceship (₹569/yr).**
      A `.in` transfer includes a free 1-year extension, so you only pay their renewal price.
- [ ] Optional: also register `dulypaid.co.in` (Porkbun, ₹553/yr) so nobody takes the look-alike.
