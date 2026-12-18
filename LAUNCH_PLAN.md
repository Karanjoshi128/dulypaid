# Launch plan, 19 Dec 2026

Karan's brief (19 Dec, while away): research what creators actually want and where the UX falls short, plan it,
build it, redo the landing page so it looks fully thought through, make `joshikaran.work@gmail.com` the platform
admin with a seeded demo workspace on production, and leave the site deployed and working.

Inputs:
- Creator research: payment delays of 60 to 120 days, no visibility of where an invoice is stuck, hidden agency
  cuts, barter and TDS mismatches in AIS, the GST threshold sneaking up, unpaid usage rights, contracts that live in
  DMs, ASCI disclosure risk. Nearest rival: CreatorKhata (₹199/mo). The 2025 Income-tax Act moved 194C/194J/194R into
  s.393 (already reflected in the app).
- Landing reference study (Pitch, Mercury, Ramp, Cal.com, Tally, Zerodha, Wise, Passionfroot, Refrens, Jar, CRED,
  Linear, Raycast, Lemon Squeezy): left-aligned hero with the product visible, one primary CTA label, real UI as
  HTML mockups, honest trust (worked example, "what we don't do", exact free-plan limits), no fake proof.
- UX audit of every screen in the running build (report in the session scratchpad).

## 1. Get paid: the brand-facing invoice page (done)

The biggest creator pain is chasing money, and the brand's accounts team needs a single place to pay from.

- [x] `/i/<token>`: the invoice, amount payable after TDS, a UPI QR and "Open UPI app" deep link, bank details with
      copy buttons, PDF download, and "Already paid? Let them know" with a UTR field.
- [x] Every issued invoice gets an unguessable token (128-bit). Older invoices get one the first time they are shown.
- [x] Views by anyone outside the workspace are counted. The first view leaves a bell notification ("Glowkind opened
      invoice AK/26-27/003"); "says it's paid" leaves another, and a banner on the invoice.
- [x] The invoice email has a "View and pay online" button; WhatsApp and email nudges include the link.
- [x] Invoice page: "Brand link" panel with copy, WhatsApp share, preview, and opened count.
- [x] `/i/` is noindex and disallowed in robots.txt.

## 2. Landing page rebuild (done)

Section order: sticky nav, hero, compliance strip, where the money leaks, how it works (3 steps), five feature rows
with real UI mockups, the ₹1 lakh calculator, India specifics, creators vs managers, pricing, what we do and don't
do, FAQ, closing CTA, footer.

- Hero: left-aligned headline naming the pain, the mechanism in the sub, "Start free" plus "See how it works", and a
  product collage on the right (WhatsApp nudge, invoice card with UPI QR, paid toast).
- One CTA label everywhere ("Start free"), four placements.
- Real product UI as HTML mockups (deals board, invoice, reminder ladder, tax calendar, media kit). Example data is
  labelled. Nothing smaller than 12px.
- Graphics: flat sticker set and two illustrations, generated with the OpenAI image API (Codex image jobs failed on
  this account) and cut out to transparent PNG.
- No fake testimonials, user counts or logos. Trust comes from the worked example, exact limits, and a plain list of
  what Dulypaid does and doesn't do.

## 3. Product features (small, high impact)

- [x] Brand payer history: "Glowkind usually pays 52 days after the invoice" from the workspace's own data, on the
      brands list, the brand page and the deal page.
- [x] GST threshold meter on the Tax page for unregistered creators: turnover this FY (fees + barter value) against
      ₹20 lakh, warning from ₹15 lakh.
- [x] Usage rights and exclusivity: reminders 14 days before `usageRightsUntil` / `exclusivityUntil` end, and both
      dates on the calendar.
- [x] Brand statement of account: one printable page per brand with invoices, receipts, TDS and the balance.
- [ ] Deal page: the main button follows the money state (raise invoice, send, chase, record payment). Partly done:
      invoice pages lead with Send, then Record payment; the deal page leads with the WhatsApp nudge when late.
- [x] Fixes from the UX audit: false tax alarms, one money basis per screen, board by payment state, shorter deal
      form, typed dates, share dialog without email, "Ready to send", phone nav, onboarding, number formats.

## 4. Production

- [x] `prisma db push` on production (new invoice columns; the MSME 6.25% default).
- [x] Seed a full demo workspace for `joshikaran.work@gmail.com` (who is already the platform admin via
      `PLATFORM_ADMIN_EMAILS`). Brand contacts in the seed use `.example` addresses, so nothing is emailed to strangers.
- [ ] Typecheck, lint, unit tests, production build, Playwright page/interaction/validation audits, screenshots.
- [ ] Commit, push, wait for the Vercel deploy, then smoke-test dulypaid.in.

## Needs Karan

- Razorpay keys and plans (billing stays off until then; the app says early access is free).
- Rotate the Cloudflare R2 keys that were printed in chat, then add `S3_*` to Vercel. Until then files go to Supabase
  Storage, which works.
- Legal entity, address and grievance officer (`NEXT_PUBLIC_LEGAL_*`), and a support inbox.
- Optional: Turnstile keys for the public forms; Vercel Pro before charging.
