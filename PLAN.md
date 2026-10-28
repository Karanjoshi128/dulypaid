# Dulypaid: the business back-office for creators

> Product name **Dulypaid**, at [dulypaid.in](https://dulypaid.in). It was built under the working name
> *Bahi* (बही, the red ledger book Indian businesses keep their accounts in), which still shapes the design.
> The name lives in one constant (`src/lib/brand.ts`), so renaming is a one-line change.

## Build status (25 Oct 2026)

All phases P0-P16 below are built. Each one was checked with a typecheck, lint, 47 unit tests, a
production build, screenshots at 390px and 1440px (light and dark), and scripted browser flows. The
flows were: onboarding; deal → invoice → payment → auto-close; inquiry → inbound deal; link click
counting; mark filed; team invite and accept; workspace delete.

The UI then had a full audit pass using the Playwright audits in `scripts/qa/`, run against a
production build. All three came back clean:

- **Pages:** 470 page loads (47 routes, light and dark, at 360, 390, 768, 1024 and 1440px).
- **Interactions:** every dialog, menu and sheet opened and checked.
- **Validation:** every form submitted empty or invalid.

The checks cover overflow, clipped or collapsed content, select popup colours, focus handling and
axe-core WCAG 2 AA.

These parts are built but couldn't be exercised end to end without live keys: Supabase email-code
sign-in, Resend sending (digests, invoice email, nudges, invites), Supabase Storage uploads, Razorpay
checkout and webhook, and AI brief import. Each is behind a feature check and fails safe when its key
is missing. SETUP.md lists the keys.

This is the build plan. It records what the research found, what gets built, how the money
math works, and how every piece is verified before handover.

---

## 1. Research

### 1.1 The reel (what the creator built)

Source: [@nidhi_kunwarr reel](https://www.instagram.com/reel/De4V3aTMV00/) (1.2M followers, an
Emergent #ad). I downloaded it and read it frame by frame. Her app is called "my business." and does this:

| Screen | What it shows |
| --- | --- |
| Overview | "Good morning, Nidhi." · N brand deals on the books · 1 overdue · 1 due this week. KPI tiles: total locked deal value, total net receivable, payments received, outstanding. "Needs your attention" list + "Next up" (GSTR-1, advance tax instalment). |
| Brand deal page | `BRAND DEAL · FY 2026-27`, brand name, deliverable chips (Due soon · Published · Published). **Financial breakdown:** Locked deal value ₹1,00,000 → Agency fee 20% −₹20,000 → Amount after agency fee ₹80,000 → TDS 10% (on amount after agency fee) −₹8,000 → **Net receivable ₹72,000**. **GST shown separately:** taxable ₹80,000, GST 18% +₹14,400, total invoice ₹94,400. **Estimated amount received in bank ₹86,400** (invoice − TDS). Footnote: GST is owed to the government and never deducted from net receivable; TDS is never deducted from GST. |
| Deals table | Filter tabs: All · Not invoiced · Invoice sent · Payment pending · Due soon · Overdue · Partially paid. Columns: brand (with "45-day cycle" chip), locked price, net receivable, invoice date, payment due (+45 days, "overdue by 12 days"), amount received, outstanding. |
| Reminders | "Nothing slips through." Payment reminders 5 days before due, overdue alerts the day after. Tax, GST, approvals and video deadlines tracked. In-app notification centre with tabs Unread · All · Overdue · Payments · Tax & GST · Campaigns, each row with a ✓. |
| Email digest | Daily email: "my business. · 8 reminders, 1 overdue". Lists payment overdue, TDS deposit confirmation pending (confirm in Form 26AS), awaiting brand approval, video submission due in 3 days (1 Reel + 2 Stories), payment due in 5 days, GSTR-1 / GSTR-3B / GST payment deadlines. |

Her story: brands pay on a 45-day cycle from the go-live date; she gets ₹72,000 of a ₹1 lakh deal;
she files GST returns and pays advance tax; she needed one place for payment timelines, deadlines,
go-live dates and campaigns.

### 1.2 Compliance facts the product depends on (verified Oct 2026)

| Fact | Detail | Source |
| --- | --- | --- |
| New Income-tax Act | The Income-tax Act 2025 replaced the 1961 Act from **1 Apr 2026**; "tax year" replaces "previous year/AY". | [PKC](https://www.pkcindia.com/blog/tds-on-professional-fees-2026/), [TaxTMI](https://www.taxtmi.com/tmi_notes?id=1869) |
| TDS on professional fees | Old s.194J is now **s.393**: 10% professional, 2% technical; ₹50,000 annual threshold. | [Busy](https://busy.in/tds/section-393-tds-on-professional-and-technical-fees-rates-threshold-due-dates-and-compliance-guide-for-tax-year-2026-27/), [SAG Infotech](https://blog.saginfotech.com/section-393-1-table-s-no-6-iii-tds) |
| Form 26AS | Replaced by **Form 168** (portal shows both during transition). | [Business Standard](https://www.business-standard.com/finance/personal-finance/form-26as-replaced-by-form-168-here-s-step-by-step-process-to-download-it-126051100445_1.html), [Taxscan](https://www.taxscan.in/top-stories/income-tax-e-filing-portal-update-taxpayers-can-now-access-both-form-26as-and-form-168-1448661) |
| GST returns | Monthly: GSTR-1 by the **11th**, GSTR-3B by the **20th**. QRMP: GSTR-1 by the **13th** after the quarter, GSTR-3B by the **22nd/24th** (state category), PMT-06 monthly payment by the **25th**. | [LegalWiz](https://www.legalwiz.in/blog/gst-compliance-calendar-for-fy-2026-2027), [GimBooks](https://www.gimbooks.com/blog/gst-compliance-calendar-july/) |
| SAC code | **998361** (advertising/promotional services) is the common code for influencer invoices; 18% GST. User-editable. | [Busy](https://busy.in/sac-code-998361/), [TaxGuru](https://taxguru.in/?p=1028048) |
| Advance tax | 15 Jun 15% · 15 Sep 45% · 15 Dec 75% · 15 Mar 100% (s.404, liability ≥ ₹10,000 after TDS). Presumptive taxpayers may pay 100% by 15 Mar. | [India Briefing](https://india-briefing.com/news/indias-advance-tax-due-dates-tax-year-2026-27-45178.html/), [ClearTax](https://www.cleartax.in/s/advance-tax) |
| MSME 45-day rule | MSMED Act s.15: buyers must pay a registered MSME within the agreed date, max **45 days** (15 if no written terms). s.16: compound interest, monthly rests, at **3× the RBI bank rate** (5.50% → 16.5% p.a., last verified Jul 2026). The 2026 amendment isn't notified yet. | [LiveLaw](https://www.livelaw.in/amp/law-firms/law-firm-articles-/the-stringency-of-interest-provisions-under-msmed-act-implementation-and-judicial-interpretation-310929), [CalcGuru](https://calcguru.in/?p=1858) |

**Product rule:** tax rates, the SAC code, the bank rate and due-date offsets are **settings with
sensible defaults**, never hard-coded truths. The UI says "check with your CA" where the law is
ambiguous (e.g. whether a brand deducts 10% professional or 1%/2% contract TDS).

### 1.3 Market

- **CreatorKhata** ([Product Hunt](https://www.producthunt.com/p/creatorkhata/creatorkhata), [SaaSHub](https://www.saashub.com/creatorkhata)):
  GST/TDS invoices, brand-deal pipeline, MSME follow-ups, AI captions. ₹199/mo or ₹1,799/yr.
  The closest competitor; positioned as an invoicing tool.
- Agency platforms (Kofluence, Qoruz, Winkl) serve brands, not the creator's own books.
- Global tools (Beacons, Passionfroot) do media kits and storefronts, not Indian GST/TDS.

**Positioning:** the creator's whole business in one place. That means deals, deliverables,
invoices, payments, TDS, GST deadlines, affiliates and a media kit, plus a daily digest so nothing
slips. Built for creators **and their managers** (one manager can run several creator workspaces).

### 1.4 Infrastructure (free tiers, verified)

| Service | Free tier | Notes |
| --- | --- | --- |
| Vercel Hobby | Hosting; 100 cron jobs, **once a day** minimum, ±59 min precision | Hobby is non-commercial. Move to Pro ($20/mo) once you charge customers, or host on Cloudflare. [Docs](https://vercel.com/docs/cron-jobs/usage-and-pricing) |
| Supabase Free | 500 MB Postgres, 50k MAU auth, 1 GB storage, 2 projects | Pauses after 7 idle days; the daily cron keeps it awake. Default auth email is **2/hour**, so custom SMTP (Resend) is mandatory. [Resend guide](https://www.resend.com/docs/knowledge-base/getting-started-with-resend-and-supabase) |
| Resend Free | 3,000 emails/mo, **100/day** | Needs a verified domain. Used for digests, invoices, brand nudges, invites, and as Supabase's SMTP. |
| Razorpay | No fixed fee, ~2% per transaction | Subscriptions API; needs business KYC. [Integration guide](https://razorpay.com/docs/payments/subscriptions/integration-guide/) |
| Vercel AI Gateway | Monthly free credit | Optional: "paste a brand's email → deal filled in". Off when no key. |

The only unavoidable cost is a **domain** (~₹800/yr). Everything else starts free.

---

## 2. Product scope (v1, built now)

### 2.1 Navigation

```
Business   Overview · Deals · Brands · Calendar
Money      Invoices · Payments · Tax & GST · Expenses · Reports
Growth     Affiliates · Media kit
Footer     Reminders (badge) · Settings · workspace switcher · account menu
```

### 2.2 Modules and acceptance criteria

**Overview (dashboard)**
- Greeting by time of day (IST) + one-line status ("7 deals on the books · 1 overdue · 2 due this week").
- KPI tiles for the current FY: booked (locked value), net receivable, received, outstanding.
- "Needs your attention" (top reminders) and "Next up" (deadlines, go-lives).
- Cash-flow strip: expected bank credits over the next 8 weeks.
- Monthly income chart (received vs invoiced, FY).
- First-run setup checklist (business details, first deal, first invoice, reminders email).

**Deals**
- Table view with the reel's filter tabs: All · Not invoiced · Awaiting payment · Due soon · Overdue · Partially paid · Paid. Columns: brand, campaign, locked value, net receivable, invoice date, payment due (+N-day chip, overdue by N days), received, outstanding.
- Board view by stage: Inbound → Negotiating → Confirmed → In production → Delivered → Closed (+ Lost).
- Search, FY filter, sort.
- Create/edit deal: brand (pick or create inline), campaign, platforms, locked value, agency fee % + mode, TDS preset, GST (auto from business + brand state, override), payment terms (days, from go-live or invoice), dates, barter flag, exclusivity/usage-rights end dates, notes.
- **Deal page:** header with stage + payment status; the **financial breakdown card** (reel parity, live); deliverables with per-item status (Not started → Drafting → Submitted → Changes requested → Approved → Live, with dates and live URL); invoices and payments for the deal; files (contracts, briefs); activity timeline.
- **Import from brief (AI, optional):** paste a brand's email; brand, fee, deliverables, dates and terms are pre-filled for review.

**Brands**
- Brand/agency directory with GSTIN, state, billing address, contacts, default terms, notes.
- Brand page: lifetime value, deals, average days-to-pay, outstanding.

**Invoices**
- GST tax invoice (or bill of supply when not GST-registered; export under LUT). CGST+SGST vs IGST from place of supply.
- Gapless numbering per FY (`PREFIX/26-27/001`, ≤ 16 chars per GST rules); drafts get no number until issued.
- Line items with SAC; TDS expected line; bank + UPI details; MSME/Udyam note; signature name.
- PDF download (server-rendered) and **email to the brand** with the PDF attached.
- Statuses: Draft · Issued · Sent · Partially paid · Paid · Cancelled (number retained).

**Payments (receivables)**
- Ledger of every invoice: expected in bank, received, TDS deducted, outstanding, due date, days late.
- Record a payment (date, amount credited, TDS deducted, mode, UTR); partial payments supported.
- **Nudge the brand:** a polite templated reminder email (with MSME interest line if registered) sent from the app with reply-to set to the creator, or copied to the clipboard.

**Tax & GST**
- Deadline calendar for the FY: GSTR-1, GSTR-3B, PMT-06 (QRMP), advance tax instalments, ITR, quarterly TDS checks. Mark as filed (with ARN/notes).
- GST summary per month: taxable value, CGST/SGST/IGST from invoices; GST input from expenses; net estimate.
- **TDS tracker:** every TDS deduction by quarter; status Pending → Confirmed in Form 168/26AS → Mismatch; certificate (Form 16A) received toggle; FY total claimable.
- Advance tax helper: enter estimated tax; see the cumulative instalment amounts and what's paid.

**Calendar**
- Month grid + agenda list: draft due, go-live, payment due, tax deadlines. Colour-coded, mobile agenda view.

**Expenses**
- Business expenses with category, vendor, GST paid (input credit), optional deal link (campaign profitability).

**Reports**
- FY summary: income by month, by brand, by platform; TDS and GST totals; expenses; affiliate income.
- **CA pack:** CSV exports for deals, invoices (GSTR-1 friendly), payments/TDS, expenses, affiliate earnings.

**Affiliates**
- Programs (Amazon Associates, Flipkart, Myntra/EarnKaro, brand-direct codes): commission, cookie window, payout threshold, dashboard link.
- **Tracked short links** (`/l/slug`) with daily click counts; coupon codes; show-on-media-kit toggle.
- Earnings log by month with status (Pending → Approved → Paid).

**Media kit (public page)**
- `/c/handle`: profile, niches, languages, socials with follower counts, rate card, past brands, tracked links, and an **inquiry form**. Inquiries land in Deals as *Inbound* and notify the owner.
- Shareable OG image generated per creator.

**Reminders (notification centre)**
- Tabs: Unread · All · Overdue · Payments · Tax & GST · Campaigns. Mark done/read; mark filed for tax items.
- Rules in §4.3. Daily email digest (daily / weekly / off per member).

**Settings**
- Profile · Business (legal name, PAN, GSTIN, state, address, MSME/Udyam) · Invoicing (prefix, bank, UPI, SAC, terms, signature) · Defaults (agency fee, TDS preset, GST rate, reminder lead days) · Team (invite by email; roles Owner / Manager / Accountant / Viewer) · Billing · Data (export everything, delete workspace).

**Platform admin** (`/admin`, for Karan): signups, workspaces, plans, deal counts; comp a workspace to Pro.

**Marketing site**
- Landing with a live **deal calculator** (₹1 lakh → ₹72,000 explainer), features, digest preview, pricing, FAQ.
- Legal pages Razorpay requires: Privacy, Terms, Refund & Cancellation, Contact.
- SEO: metadata, sitemap, robots, generated OG images.

### 2.3 Plans

| | Free | Pro ₹299/mo (₹2,999/yr) |
| --- | --- | --- |
| Active deals | 10 | Unlimited |
| Invoices per month | 3 | Unlimited |
| In-app reminders, tax calendar, TDS tracker | ✓ | ✓ |
| Email digest, brand nudges, invoice email | – | ✓ |
| AI brief import | – | ✓ |
| Team members | Owner only | Unlimited |
| Affiliate links | 5 | Unlimited |
| File attachments | – | ✓ |
| Media kit, CSV exports | ✓ | ✓ |

Until Razorpay keys are configured, every workspace is in **Early access** (all Pro features on),
so the first creators can onboard before billing exists. Prices live in `src/lib/plans.ts`.

### 2.4 Out of scope for v1 (roadmap)

Instagram/YouTube API stats sync (needs Meta/Google app review; manual follower counts for now),
foreign-currency deals with FX gains, e-invoicing IRN (only for ₹5 Cr+ turnover), a mobile app,
WhatsApp reminders (paid API), and automatic bank reconciliation.

---

## 3. Architecture

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, Server Components, Server Actions), TypeScript strict | Same stack as Cue; proven on Vercel. Note: `middleware.ts` is now `proxy.ts`. |
| UI | Tailwind v4, shadcn on Base UI (`render` prop, not `asChild`), framer-motion, lucide, sonner, cmdk | Cue's primitives, restyled. |
| DB | Supabase Postgres + **Prisma 6** | Cue's lesson: Prisma 7's adapter change was friction. Tables live in a **private `app` schema** so Supabase's public REST API can't expose them. |
| Auth | Supabase Auth: **email one-time code** (not a magic link; mail scanners burn links) + optional Google | Free to 50k MAU. |
| Email | Resend over its REST API | Digests, invoices, nudges, invites; also Supabase SMTP. |
| PDF | `@react-pdf/renderer` on the server with a bundled TTF that has the ₹ glyph | Real PDFs to attach to emails. |
| Files | Supabase Storage, private bucket, signed upload/download URLs | Direct browser upload dodges Vercel's 4.5 MB body limit. |
| Jobs | Vercel Cron, daily 03:00 UTC (08:30 IST): reminders, digests, keep-alive | Fits Hobby's once-a-day limit; reminders also re-sync on page load. |
| Billing | Razorpay Subscriptions + signed webhook | India-native; UPI/cards. |
| AI | AI SDK + Vercel AI Gateway, structured output | Optional; hidden when unconfigured. |

### 3.1 Data model (Prisma, `app` schema)

```
User            id, email (unique), name, createdAt, lastSeenAt
Workspace       id, name, handle (unique), legal/business fields, invoice settings,
                defaults (agency fee, TDS, GST, terms, lead days), media-kit fields,
                plan, subscription fields, notificationsSyncedAt
Membership      userId+workspaceId (unique), role OWNER|MANAGER|ACCOUNTANT|VIEWER, digest
Invite          workspaceId, email, role, token, expiresAt, acceptedAt
Brand           workspaceId, name, kind BRAND|AGENCY, GSTIN, stateCode, address, terms, notes
BrandContact    brandId, name, email, phone, role, isBilling
Deal            workspaceId, brandId, title, stage, platforms[], amount (paise),
                agencyFeeBps, agencyFeeMode, tdsPreset, tdsBps, gstBps, supplyType,
                paymentTermsDays, termsFrom, dates, isBarter, exclusivity/usage ends, notes
Deliverable     dealId, type, platform, qty, title, status, draftDueOn, submittedAt,
                approvedAt, goLiveOn, wentLiveAt, liveUrl
Invoice         workspaceId, dealId?, brandId, number?, fy, seq?, status, issueOn, dueOn,
                supplyType, placeOfSupply, snapshot JSON (seller + buyer at issue time),
                taxable, cgst, sgst, igst, total, tdsExpected (all paise), sentAt, sentTo
InvoiceItem     invoiceId, description, sac, qty, rate, amount
InvoiceCounter  workspaceId+fy (unique), lastSeq       ← gapless numbering in a transaction
Payment         workspaceId, dealId, invoiceId?, receivedOn, amount, tdsDeducted, mode, reference,
                tdsStatus PENDING|CONFIRMED|MISMATCH, tdsCertificate
Expense         workspaceId, dealId?, spentOn, category, vendor, amount, gstAmount
TaxFiling       workspaceId, kind, period (unique per kind), dueOn, filedOn, reference, amount
Notification    workspaceId, key (unique per workspace), category, kind, severity, title, detail,
                href, dueOn, readAt, resolvedAt
AffiliateProgram, AffiliateLink (slug unique, clicks), LinkClickDay (linkId+day), AffiliateEarning
SocialProfile, RateCardItem, Inquiry
Attachment      workspaceId, dealId?, name, path, size, mime
Activity        workspaceId, dealId?, actorId?, type, message, createdAt
```

**Money is integer paise** (`Int`), so there's no float drift and GST paise survive. That caps a
single value at ₹2.14 crore; zod enforces a ₹2 crore input limit with a clear message.
**Due dates are `@db.Date`**, and every "today" is computed in Asia/Kolkata. A date-only value
never shifts across midnight.

### 3.2 Security

- Every query is scoped by `workspaceId` through `requireMember(role)`. Writes check role.
- Server Actions validate input with zod and return `ActionResult` (never leak stack traces).
- Tables live outside Supabase's exposed `public` schema, so the anon key can't read them.
- Cron requires `Authorization: Bearer CRON_SECRET`. Webhooks verify the HMAC on the raw body.
- Public URLs (links, socials, live URLs) must be http(s): this blocks `javascript:` XSS and open redirects to odd schemes.
- Inquiry form: honeypot + minimum fill time + DB throttle per email/IP hash; optional Turnstile.
- Security headers: HSTS, X-Frame-Options DENY (public page allows nothing to frame it), nosniff, Referrer-Policy, Permissions-Policy.
- Dev login exists only when Supabase isn't configured **and** NODE_ENV ≠ production (fails closed).

---

## 4. Domain logic (the part that must be right)

### 4.1 Deal breakdown (`src/lib/finance.ts`)

```
A  = locked deal value (excl. GST)
F  = round(A × agencyFee%)
Mode "agency deducts" (default, the reel):   taxable = A − F
Mode "I pay the agency":                     taxable = A        (F is paid out separately)
TDS   = round(taxable × tds%)          ← TDS is on the value excluding GST (CBDT circular 23/2017)
GST   = intra-state: CGST = SGST = round(taxable × gst%/2);  inter-state: IGST = round(taxable × gst%)
        export under LUT or not GST-registered: 0
Invoice total        = taxable + GST
Expected bank credit = invoice total − TDS
Net receivable       = taxable − TDS (− F in "I pay the agency" mode)
```
Reel check: A = 1,00,000, 20%, 10%, 18% → F 20,000 · taxable 80,000 · TDS 8,000 ·
**net 72,000** · GST 14,400 · **invoice 94,400** · **bank 86,400**. This is a unit test.

### 4.2 Payment status (per invoice → per deal)

```
settled     = Σ (amount received + TDS deducted) over the invoice's payments
outstanding = invoice total − settled            (≤ ₹1 counts as paid)
OVERDUE     unpaid and dueOn < today
DUE_SOON    unpaid and dueOn within lead days (default 5)
PARTIAL     settled > 0
AWAITING    issued/sent, not yet due
NOT_INVOICED  deal has no live invoice
```
A deal takes its most urgent invoice status. Invoice due date = issue date + terms, or go-live +
terms when terms run from go-live (the brand's 45-day cycle).

### 4.3 Reminder rules (`src/lib/reminders.ts`, keyed so re-runs never duplicate)

| Key | Fires | Category |
| --- | --- | --- |
| `due:{invoice}` | 5 days (lead) before due → "Payment due in N days" | Payments |
| `overdue:{invoice}` | from the day after due → "Payment overdue by N days" (+ MSME interest so far) | Overdue |
| `invoice:{deal}` | all deliverables live, no invoice for 2+ days → "Raise the invoice" | Payments |
| `tds:{payment}` | TDS deducted, unconfirmed, after the quarter's TDS return date + 5 days → "Confirm in Form 168/26AS" | Tax & GST |
| `draft:{deliverable}` | draft due within 3 days or late | Campaigns |
| `approval:{deliverable}` | submitted 3+ days ago, not approved → "Awaiting brand approval" | Campaigns |
| `golive:{deliverable}` | approved, goes live today/tomorrow | Campaigns |
| `exclusivity:{deal}` | exclusivity ends within 7 days | Campaigns |
| `tax:{kind}:{period}` | GST return/payment within 10 days, advance tax within 15, ITR within 30; skipped once filed | Tax & GST |

Sync = compute the active set → upsert by key (read state survives) → resolve keys no longer
active. It runs in the daily cron and lazily on app load (at most every 10 minutes per workspace).

### 4.4 Tax calendar (`src/lib/tax-calendar.ts`)

- FY = 1 Apr – 31 Mar; label `2026-27`.
- Monthly GST: GSTR-1 on the 11th and GSTR-3B on the 20th of the next month.
- QRMP: GSTR-1 on the 13th after the quarter; GSTR-3B on the 22nd/24th by state category (state table built in); PMT-06 on the 25th for the quarter's first two months.
- Advance tax: 15 Jun / Sep / Dec / Mar at 15/45/75/100%.
- ITR: 31 Jul (editable; 31 Oct if audited).
- TDS visibility: quarterly TDS return dates 31 Jul, 31 Oct, 31 Jan, 31 May.

### 4.5 MSME interest

`interest = P × ((1 + 3×bankRate/12)^months − 1)`, with monthly rests from the due date. The bank
rate is a setting (default 5.50%). Shown in overdue reminders and nudge emails only when the
workspace is Udyam-registered.

---

## 5. Design system: "the ledger"

Inspired by Cue's look (editorial serif headlines, mono labels, inset app panel, hairline borders,
calm surfaces), with its own identity:

- **Concept:** a modern bahi-khata. Warm ledger paper, ink, and red ink only where money is at risk.
- **Colour:** paper `#F7F5F0` on a `#ECE8DF` canvas, ink `#17140F`; brand vermilion `#D9472B`
  (logo, margin rule, key accents). Status inks: due-soon amber, paid green, overdue red,
  awaiting blue, draft grey. Dark mode is a "night ledger" in warm black.
- **Type:** Newsreader (headlines, italic accents), Geist (UI), Geist Mono (all money, dates, labels).
- **Ledger details:** right-aligned tabular figures; deductions in red with a minus; totals with
  an accounting **double rule**; a thin red **margin rule** on ledger cards; ruled-paper
  backgrounds for heroes and empty states; a rubber-stamp "PAID" on settled invoices.
- **Copy:** plain, specific, no em dashes, no hype words.
- **Responsive:** sidebar ≥ 768px wide and ≥ 480px tall; a sheet nav below that. Tables become
  stacked cards on phones. Every page is checked at 390px and 1440px with no horizontal scroll.

---

## 6. Build phases

| # | Phase | Done when |
| --- | --- | --- |
| P0 | Scaffold: deps, configs, UI primitives, tokens, fonts, logo, git | `pnpm build` passes on an empty shell |
| P1 | Prisma schema, money/date/finance/tax/reminder libs + unit tests | Vitest green, reel numbers reproduced |
| P2 | Auth (OTP, Google, dev), proxy session refresh, onboarding, workspaces, roles, invites | Sign in → onboard → dashboard locally |
| P3 | App shell: sidebar, topbar, mobile sheet, command menu, workspace switcher | Shell correct at 390/768/1440 |
| P4 | Brands + Deals (table, board, form, deal page, deliverables, files, activity, AI import) | Full CRUD works end to end |
| P5 | Invoices (numbering, PDF, email) + Payments (record, ledger, nudges) | PDF renders ₹ correctly; numbering gapless |
| P6 | Reminders engine, notification centre, cron, email digest | Seeded data produces the reel's reminders |
| P7 | Tax & GST centre (calendar, GST summary, TDS tracker, advance tax) | Filing a return clears its reminder |
| P8 | Calendar | Month + agenda views, mobile |
| P9 | Affiliates (programs, links + redirect + clicks, earnings) | Clicking `/l/x` counts and redirects |
| P10 | Media kit (socials, rate card, public page, inquiries, OG image) | Inquiry creates an inbound deal |
| P11 | Expenses, Reports, CSV exports | CSVs open cleanly in Excel |
| P12 | Settings, team, billing (Razorpay), platform admin | Early-access mode works keyless |
| P13 | Marketing site, legal pages, SEO | Lighthouse-clean landing |
| P14 | Hardening: headers, error/loading/404 states, a11y, perf | No console errors |
| P15 | Verification: unit, typecheck, lint, build, browser E2E at phone + desktop, independent review | All green; fixes applied |
| P16 | Docs: README, SETUP.md, `.env.example`, `.env.local`, keys checklist | Karan can deploy from SETUP.md alone |

## 7. Verification

1. `vitest`: finance (reel parity, rounding, modes), GST split, invoice numbers, FY, tax calendar, reminders, MSME interest, INR formatting.
2. `tsc --noEmit`, `eslint`, `next build`.
3. Throwaway Postgres 17 on port 55432: `prisma db push`, seed a realistic demo workspace.
4. Playwright on every route at **390×844** and **1440×900**: screenshots, console errors, no horizontal overflow. Core flows: create deal → add deliverables → issue invoice → download PDF → record payment → reminder resolves; filing a GST return clears its reminder; link click counts; inquiry becomes a deal.
5. An independent review agent reads the finance math and the auth/tenant scoping cold.

## 8. What Karan provides (filled in at handover)

Supabase project (URL, anon key, service role key, DB URLs) · Resend API key + verified domain ·
Razorpay key id/secret, webhook secret, plan ids · `CRON_SECRET` (generated) · optional Google
OAuth client, AI Gateway key, Turnstile keys · domain name · legal entity name/address/contact email
for the legal pages · final product name.
