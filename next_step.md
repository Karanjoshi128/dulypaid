# Dulypaid: next steps

The domain **`dulypaid.in`** is bought (GoDaddy) and its DNS is managed on Cloudflare. This is the order to launch
in. Tick items off as you go. The detailed clicks for step 5 are in [SETUP.md](SETUP.md).

## 1. Rename and logo ✅ done

- [x] "Bahi" renamed to **Dulypaid** across the app, emails, invoice PDFs, legal pages, share images and docs.
- [x] New logo: a lowercase "d" standing on an accounting double rule (the line a ledger draws under a
      settled total), on the vermilion tile. Wordmark: "duly" upright, "paid" in italic.
- [x] `dulypaid.in` set as the default in `.env.example` and SETUP.md.

## 2. Claim the name everywhere else (you, ~15 min)

- [ ] Instagram `@dulypaid` (or `@dulypaid.in`), plus X and a LinkedIn company page.
- [ ] Trademark on [IP India](https://ipindia.gov.in): file in **class 42** (software as a service). About ₹4,500 per
      class with Udyam or startup registration. Several "duly" domains were registered in 2026, so file early.

## 3. Move DNS to Cloudflare ✅ done (28 Oct 2026)

The domain stays registered at GoDaddy; only its DNS moves. Cloudflare Registrar doesn't sell `.in`.

- [x] Added `dulypaid.in` to Cloudflare (Free plan) and deleted GoDaddy's parked-page records. `_dmarc` kept.
- [x] GoDaddy nameservers changed to `faye.ns.cloudflare.com` and `rayden.ns.cloudflare.com`. DNSSEC was off.
- [x] Cloudflare shows the domain active; the `.in` registry serves the Cloudflare nameservers.
- From here on, every DNS record goes in **Cloudflare → DNS → Records**, never in GoDaddy.

## 4. Email that can receive replies (you, ~20 min)

Resend only *sends* email. To receive mail at `support@dulypaid.in` and `hello@dulypaid.in`:

- [ ] Create a free **Zoho Mail** account (or Google Workspace) for `dulypaid.in`.
- [ ] Add its MX, SPF and DKIM records in **Cloudflare → DNS**. They don't clash with Resend, which sends from a
      subdomain.
- [ ] Send a test mail to `support@dulypaid.in` and check it arrives.

Simpler alternative: Cloudflare **Email Routing** (free) forwards `support@` and `hello@` to your Gmail. You can read
everything there; replying *as* `support@` then needs Gmail's "Send mail as" pointed at Resend's SMTP.

## 5. Go live (you click, ~1 hour; follow [SETUP.md](SETUP.md))

1. [ ] **Supabase** (region Mumbai): create the project, copy the database URLs and keys into `.env.local`, run
       `pnpm db:push`, set the auth URLs to `https://dulypaid.in`, and paste the 6-digit-code email template.
2. [ ] **Resend:** add the domain `dulypaid.in`, then add the DNS records it shows in **Cloudflare → DNS**. Connect
       Resend to Supabase so sign-in codes go through it.
3. [ ] **Backblaze B2** (deal files): create a private bucket and an application key, put the four `S3_*` values in
       `.env.local`, then run `node --env-file=.env.local scripts/b2-setup.mjs` once. Steps: SETUP.md, "File storage on
       Backblaze B2". Without it, files go to Supabase Storage.
4. [x] **Vercel:** done 28 Oct 2026. Code is at github.com/Karanjoshi128/dulypaid (public) and deployed, with
       `dulypaid.in` live on HTTPS. In Cloudflare, `@` and `www` are CNAMEs to `a9adea73dfa159ea.vercel-dns-017.com`,
       **DNS only** (grey cloud), because the orange-cloud proxy blocks Vercel's HTTPS certificate. `www` and
       `dulypaid.vercel.app` redirect to `dulypaid.in`.
       Sign-in and data don't work until step 1 (Supabase) is done and its keys are in Vercel.
5. [ ] **Environment variables in Vercel:**
   - `APP_URL=https://dulypaid.in`
   - `EMAIL_FROM="Dulypaid <hello@dulypaid.in>"`
   - `CRON_SECRET`: already generated in `.env.local`
   - `PLATFORM_ADMIN_EMAILS`: your email
   - `NEXT_PUBLIC_CONTACT_EMAIL=support@dulypaid.in`
   - the four `S3_*` values for B2
   - `NEXT_PUBLIC_LEGAL_ENTITY`, `NEXT_PUBLIC_LEGAL_ADDRESS`, `NEXT_PUBLIC_GRIEVANCE_OFFICER`,
     `NEXT_PUBLIC_LEGAL_JURISDICTION`: shown on the legal pages; Razorpay checks them during KYC.

## 6. Before you charge anyone

- [ ] **Razorpay:** finish business KYC, create the plans (₹299 a month, ₹2,999 a year), and add the webhook
      `https://dulypaid.in/api/billing/webhook`. Until then everyone gets every feature as "early access".
- [ ] **Vercel Pro** ($20 a month). The free Hobby plan doesn't allow commercial use.

## 7. Launch checks (Claude)

- [ ] Run the Playwright audits in `scripts/qa/` against `https://dulypaid.in`.
- [ ] Sign in with a real email code, send yourself a test invoice email, and check the morning digest.
- [ ] Create the demo workspace for sales calls: `SEED_EMAIL=you@dulypaid.in pnpm db:seed`.

## Domain housekeeping

- [ ] **GoDaddy auto-renew off.** The ₹99 was the first year only; GoDaddy renews `.in` at roughly ₹899–1,240.
- [ ] **About a month before it expires, transfer `dulypaid.in` to Porkbun (₹746/yr) or Spaceship (₹569/yr).**
      A `.in` transfer includes a free 1-year extension, so you only pay their renewal price. After the transfer,
      check the nameservers still point at Cloudflare.
- [ ] Optional: also register `dulypaid.co.in` (Porkbun, ₹553/yr) so nobody takes the look-alike.

## 8. From the 18 Dec 2026 review (hosting, audit, UI drafts)

**Hosting: stay on Vercel.** The new AWS Amplify (Nov 2026) has a $0 Basic plan, but it caps functions at
60 seconds, has no built-in cron (our daily reminders need one), stops serving when a monthly cap is hit, and needs
a paid AWS account. Vercel Hobby bans commercial use, so move to Vercel Pro before the first Razorpay charge.

- [ ] Deploy the uncommitted `vercel.json` change: `"regions": ["bom1"]` runs functions in Mumbai, next to the
      database. Today they run in Washington (iad1), which is why database pages take 1.4–3.2 s to start.
- [ ] Vercel Pro: set a spend limit, and consider Vercel Schedules with the Asia/Kolkata time zone for the cron.

**Security: Next.js 16.4.3 → 16.4.6 (uncommitted).** 16.4.3 has 7 moderate advisories (cache leaks, HttpOnly cookie
exposure on Edge routes, image-optimizer SVG bypass), fixed in 16.4.5+. `next build` now stops on this. Build and
51 unit tests pass on 16.4.6.

**MSME interest rate.** RBI raised the repo rate to 6.00% on 4 Dec 2026, so the Bank Rate is 6.25% and MSME interest
is 18.75% a year. The schema default is now 625 (was 550).
- [x] Run `pnpm db:push` so new workspaces get 6.25% (done 19 Dec 2026).
- [ ] Existing workspaces: Settings → Defaults → "RBI bank rate" → 6.25%.

**Audit.** 47 routes × 5 widths × light/dark plus interactions and 26 form flows. The only issue, the red count
badges in dark mode (3.35:1), was fixed in the old sidebar and re-verified (0 problems). The sidebar
was later replaced by the Studio top bar.

**Figma** (account dndesignsbfg@gmail.com):
- Current UI, every screen as editable layers: https://www.figma.com/design/VeIkDMeoRyrCJZBKoWfjmw
- Five redesign drafts, plus the UX research and the top 15 fixes: https://www.figma.com/design/62MUSCWtotqryeJdtnVHjh

UI next steps, in this order (details on page 00 of the drafts file):
- [x] Pick a direction: **D4 Studio**, chosen 18 Dec 2026 and built the same day (`UI_STUDIO_PLAN.md`).
- [ ] Deal page: the main button follows the money state (Raise invoice → Send reminder → Chase payment → Record payment).
  The overdue case is done: "Nudge <contact> on WhatsApp" on the deal page and the dashboard.
- [x] Invoice: hosted page `/i/<token>` with UPI QR, bank details, "opened" tracking, "I've paid" claims, and a
  WhatsApp share from the invoice page (19 Dec 2026).
- [ ] Onboarding: ask for the latest brand deal first; ask for State and GST at the first invoice.
- [x] Today page: action buttons from real data; the KPI cards are now one strip.
- [ ] Reminders: a "Chasing" tab that shows what goes to brands and when.

## 9. 19 Dec 2026: launch pass

Full list in [LAUNCH_PLAN.md](LAUNCH_PLAN.md). In short:

- Brand pay page `/i/<token>` on every issued invoice, linked from the invoice email and every nudge.
- Landing page rebuilt: hero collage of the real product, five feature rows with HTML mockups, the ₹1 lakh
  calculator, pricing, what we do and don't do, FAQ. Illustrations in `public/landing/`.
- Payer history per brand ("usually pays 52 days after the invoice"), statement of account per brand, GST
  threshold meter, usage-rights and exclusivity reminders, the shorter new-deal form, typed dates, a share
  dialog when email isn't available, "Ready to send" invoices, onboarding and phone-nav fixes.
- Production: schema pushed, and `joshikaran.work@gmail.com` (platform admin) owns the seeded "Aanya Kapoor"
  workspace (`/c/aanya-demo` is the sample media kit the landing links to).

## 10. 19 Dec 2026: landing redesign (R2)

- After two rounds of drafts (L1 to L5, then reference-based R1 to R5, all in Figma file `62MUSCWtotqryeJdtnVHjh`),
  Karan picked **R2, modelled on Gumroad's layout** in Dulypaid colours: hairline header, outlined bento, the
  invoice → pay link → nudge → paid loop, one giant ₹86,400, pricing, FAQ, dark footer.
- Built into `src/app/page.tsx`. Styles are in `src/components/marketing/landing/landing.css`, all scoped to `.lp`.
  Space Grotesk is loaded on this page only. The page stays light even in dark mode.
- Money figures come from `computeBreakdown`, prices and limits from `src/lib/plans.ts`, and the early-access copy
  switches on `features.billing()`.
- The landing objects (logo tiles, coin, chat bubble, calendar, invoice) are 3D: modelled in Sculta, rendered in
  Blender to `public/landing/3d/`, and they float with a CSS bob, which stops under reduced motion. The source model
  and render script are in `design/3d/`.
- The old landing mockups (`mockups.tsx`, `money-bar.tsx`, `media-kit-mock.tsx`) were removed, and so were the
  `#features` and `#calculator` links in the shared header and footer.
- Figma current-UI file `VeIkDMeoRyrCJZBKoWfjmw` matches this landing as editable layers: "01.01 Home (landing)"
  (desktop 1440) and "06.01 Home (landing)" (phone 390). Both were captured from the live site with motion off;
  the image drop-shadows are baked into the PNGs and the balanced heading breaks are written as line breaks.

Still needs Karan: Razorpay keys, R2 key rotation before `S3_*` goes to Vercel, `NEXT_PUBLIC_LEGAL_*`, a support
inbox, Turnstile keys (optional), Vercel Pro before charging.
