# Dulypaid: product and technical overview

Dulypaid ([dulypaid.in](https://dulypaid.in)) is the business back-office for Indian creators and the managers who run their deals. One
workspace holds a creator's whole business: brand deals and deliverables, the real money math
(agency fee, TDS, GST), GST invoices, payments, TDS reconciliation, tax deadlines, reminders,
expenses, reports, affiliate links and a public media kit.

This document describes what is built, as of 26 Oct 2026, from the code. Related docs:

| Doc | What's in it |
| --- | --- |
| [README.md](README.md) | Engineer quick start, code map, conventions |
| [SETUP.md](SETUP.md) | Going live step by step: every account and key |
| [PLAN.md](PLAN.md) | Original research, product plan and build phases |
| [scripts/qa/README.md](scripts/qa/README.md) | The Playwright UI audits |

## Contents

1. [What it does, in short](#1-what-it-does-in-short)
2. [Tech stack](#2-tech-stack)
3. [How it fits together](#3-how-it-fits-together)
4. [Site map](#4-site-map)
5. [Public pages](#5-public-pages)
6. [Sign-in and onboarding](#6-sign-in-and-onboarding)
7. [The app shell](#7-the-app-shell)
8. [Business: Overview, Deals, Brands, Calendar](#8-business)
9. [Money: Invoices, Payments, Tax & GST, Expenses, Reports](#9-money)
10. [Growth: Affiliates, Media kit](#10-growth)
11. [Workspace: Reminders, Settings](#11-workspace)
12. [Platform admin](#12-platform-admin)
13. [API and system routes](#13-api-and-system-routes)
14. [Rules the whole app shares](#14-rules-the-whole-app-shares)
15. [Not built yet](#15-not-built-yet)

---

## 1. What it does, in short

- **Deals:** track every brand deal from inquiry to paid, with deliverables (reels, stories,
  integrations) and their draft, approval and go-live dates.
- **Money math:** a ₹1,00,000 deal with a 20% agency fee and 10% TDS shows ₹72,000 net receivable,
  a ₹94,400 invoice (with 18% GST) and ₹86,400 expected in the bank.
- **GST invoices:** gapless numbering per financial year, CGST+SGST or IGST worked out from the
  states, export under LUT, bill of supply when not registered, PDF download and email to the brand.
- **Payments:** record what reached the bank and the TDS deducted, see what's owed and when, and
  send polite payment reminders (with MSME interest when the creator is Udyam-registered).
- **Tax:** a deadline calendar (GSTR-1, GSTR-3B, PMT-06, advance tax, ITR), a GST summary, a TDS
  tracker against Form 168 (formerly 26AS) and an advance-tax helper.
- **Reminders:** an in-app notification centre and a morning email digest, so nothing slips.
- **Growth:** tracked affiliate short links with click counts, an earnings log, and a public media
  kit page whose inquiry form drops new leads straight into Deals.
- **Teams:** one person can run several creator workspaces; each workspace can invite a manager,
  an accountant or a viewer.

---

## 2. Tech stack

### 2.1 Application

| Layer | Technology | Used for |
| --- | --- | --- |
| Framework | **Next.js 16.4** (App Router, Server Components, Server Actions) | Every page and every write. `src/proxy.ts` (the new name for middleware) refreshes the sign-in session. |
| UI library | **React 19.2** | Rendering |
| Language | **TypeScript 5**, strict mode | All code |
| Styling | **Tailwind CSS 4** with design tokens in `src/app/globals.css` | All styling, light and dark themes, container queries |
| Components | **shadcn** on **Base UI** (`@base-ui/react`) | Dialogs, menus, sheets, popovers, tabs, switches, tooltips (`src/components/ui`) |
| Icons | **lucide-react** | All icons, plus hand-drawn platform icons in `platform-icons.tsx` |
| Motion | **framer-motion** | Small transitions; honours "reduce motion" |
| Toasts | **sonner** | Success and error messages |
| Command menu | **cmdk** | ⌘K search and quick actions |
| Theme | **next-themes** | Light, dark and system themes |
| Validation | **zod 4** | Every Server Action input |
| Dates | **date-fns 4** + **@date-fns/tz** | Calendar-day maths in Asia/Kolkata |
| Database access | **Prisma 6.19** | Typed queries; schema in `prisma/schema.prisma` |
| Auth client | **@supabase/ssr**, **@supabase/supabase-js** | Email one-time code and Google sign-in, session cookies, file storage |
| PDF | **@react-pdf/renderer 4** with bundled Noto Sans fonts | Server-rendered invoice PDFs (Noto has the ₹ glyph) |
| AI | **AI SDK 7** (`ai`) through **Vercel AI Gateway** | "Paste the brand's email" deal import, structured output |
| Fonts (web) | **Plus Jakarta Sans**, **Fraunces**, **Geist Mono** via `next/font` | UI text and figures, display headlines and hero money, codes |

Email (Resend) and billing (Razorpay) are called over their REST APIs with `fetch`, so there are
no SDKs for them.

### 2.2 Services

Every service except the database is optional and switches on when its keys are set. Without
a key the feature hides itself or falls back safely. `src/lib/env.ts` holds the checks.

| Service | What it does here | Keys | Without it |
| --- | --- | --- | --- |
| **Supabase Postgres** | The database. Tables live in a private `app` schema, so Supabase's public REST API can't reach them. | `DATABASE_URL`, `DIRECT_URL` | Required |
| **Supabase Auth** | Email one-time code sign-in (6 digits, not a link), optional Google | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Local development uses a dev-only email sign-in; production shows "sign-in isn't configured" |
| **Backblaze B2** (or any S3-compatible store) | Contract and brief files on deals: private bucket, browser uploads with signed URLs, 60-second download links. Used instead of Supabase Storage when set | `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Falls back to Supabase Storage |
| **Supabase Storage** | The same deal files, when B2 isn't set up (private bucket `dulypaid-files`, signed URLs) | `SUPABASE_SERVICE_ROLE_KEY`, optional `SUPABASE_BUCKET` | With neither, the Files panel is hidden |
| **Resend** | Digests, invoice emails, payment reminders, invites, inquiry alerts; also Supabase's SMTP | `RESEND_API_KEY`, `EMAIL_FROM` | No emails; invites show a copyable link |
| **Vercel** | Hosting, plus a daily cron job at 08:00 IST (`vercel.json`) | `CRON_SECRET` | The daily job is locked; reminders still refresh on page load |
| **Razorpay** | Pro subscriptions: checkout, cancel, signed webhook | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_MONTHLY`, `RAZORPAY_PLAN_YEARLY` | "Early access": every workspace gets every Pro feature |
| **Vercel AI Gateway** | Brief import. Default model `google/gemini-3.5-flash-lite` | `AI_GATEWAY_API_KEY` (or Vercel OIDC), optional `AI_MODEL` | The import panel is hidden |
| **Google sign-in** | "Continue with Google" | `NEXT_PUBLIC_AUTH_GOOGLE=1` plus the Supabase Google provider | Email code only |
| **Cloudflare Turnstile** | Bot check on media-kit inquiries | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | A honeypot, a fill-time check and rate limits still apply |

Other settings: `APP_URL` (used in links and emails), `PLATFORM_ADMIN_EMAILS` (who can open
`/admin`), and the `NEXT_PUBLIC_LEGAL_*` and `NEXT_PUBLIC_CONTACT_EMAIL` values shown on the legal
pages. `.env.example` lists every key with a comment.

### 2.3 Tooling and tests

| Tool | Used for |
| --- | --- |
| **pnpm** | Package manager (`pnpm check` runs typecheck, lint and tests) |
| **ESLint 9** with `eslint-config-next` | Lint |
| **Vitest 3** | 47 unit tests on the business rules in `src/lib/__tests__`: deal math, GST, money parsing and formatting, invoice numbers, financial years, the tax calendar, reminders, MSME interest |
| **tsx**, **dotenv-cli** | Running the seed script and Prisma commands against `.env.local` |
| **Playwright (Python)** + **axe-core 4.14** | UI audits in `scripts/qa/`: every route in light and dark at five screen widths, every dialog and menu, every form submitted empty |
| `prisma/seed.ts` | A realistic demo workspace ("Aanya Kapoor", handle `aanya-demo`) for sales calls and testing |

### 2.4 Design system: "Studio"

Adopted 18 Dec 2026 from draft D4 in the Figma file "Dulypaid — UI Drafts (5 directions)". The full
spec is `UI_STUDIO_PLAN.md`.
- **Concept:** warm and creator-native. Cream paper and ink, hot pink for the one action that
  matters, marigold for the money you keep, deals as colourful brand cards, and money said in plain
  sentences ("₹1,38,240 is on its way this month. One brand is late.").
- **Logo:** an ink lowercase "d" standing on a double rule, on a hot-pink tile tilted like a
  sticker. The wordmark is "duly" upright and "paid" in italic, set in Fraunces. One set of shapes
  (`MARK` in `src/lib/brand.ts`) draws the logo, favicon, app icon and share images.
- **Colour:** cream `#fbf3e8`, ink `#25170e`, pink `#ff4f8b`, marigold `#ffb21e`, lilac and teal
  accents. Text on pink or marigold is always ink (white on pink fails contrast). Status colours:
  due soon (marigold), paid (green), overdue (red), awaiting (violet), tax (purple). Dark mode is
  "Studio at night": cocoa black with pastel accents.
- **Type:** Fraunces for headlines, card titles and hero money (italic accents in pink); Plus Jakarta
  Sans for everything else, with tabular figures for money in tables; Geist Mono only for codes
  (GSTIN, PAN, invoice numbers in inputs).
- **Shapes:** 22px cards with a 1.5px border; bold buttons with a 1.5px ink outline; tinted pill
  statuses; pastel brand tiles; "pop" cards with a hard ink offset shadow for the one thing that
  matters on a screen; a rubber-stamp "PAID" on settled invoices.
- **Copy:** plain and specific, no em dashes.

---

## 3. How it fits together

### 3.1 A request, end to end

1. The browser asks for a page. `src/proxy.ts` refreshes the Supabase session cookie. It does no
   authorisation itself.
2. The page is a Server Component. It calls `pageCtx()` (`src/lib/auth.ts`), which finds the
   signed-in email, the user, and the current workspace. Signed-out visitors go to `/login`; users
   with no workspace go to `/onboarding`.
3. Data is read with Prisma, always filtered by the workspace id.
4. Writes are Server Actions wrapped in `runAction(capability, fn)` (`src/lib/action.ts`). That
   checks the member's role, validates input with zod, and returns `{ ok, error }`, which the UI
   shows as a toast. Expected failures read like "Your role (Viewer) can't do that."
5. After writes that affect deadlines, `touchReminders()` marks the workspace so the next page load
   re-syncs its reminders.

### 3.2 Workspaces and people

- A **User** is an email. A **Workspace** is one creator's business. A **Membership** links them
  with a role: Owner, Manager, Accountant or Viewer.
- One user can belong to many workspaces (a manager running several creators). The current
  workspace is remembered in the `dulypaid_ws` cookie and switched from the top bar.

### 3.3 Conventions that keep the numbers right

- **Money is stored as integer paise**, so there is no rounding drift. Single values are capped at
  ₹2 crore.
- **Percentages are stored as basis points** (18% = 1800).
- **Calendar dates are date-only values** (`YYYY-MM-DD`), and "today" is always worked out in India
  time, so a due date never shifts across midnight.
- **The financial year** runs 1 April to 31 March and is labelled `2026-27`.
- **Issued invoices never change.** Seller and buyer details are frozen into the invoice when it's
  issued. To change one, cancel it (the number stays used) and raise another.

### 3.4 Data model

All tables are in the `app` schema (`prisma/schema.prisma`).

| Area | Tables |
| --- | --- |
| People | `User`, `Workspace`, `Membership`, `Invite` |
| Brands | `Brand` (brand or agency, GSTIN, state, terms), `BrandContact` |
| Deals | `Deal` (stage, value, agency fee, TDS, GST, terms, dates, barter, exclusivity), `Deliverable`, `Attachment`, `Activity` |
| Invoicing | `Invoice` (number, financial year, status, supply type, frozen seller and buyer, tax amounts), `InvoiceItem`, `InvoiceCounter` (one per workspace and year, for gapless numbers) |
| Money in and out | `Payment` (amount, TDS, mode, reference, TDS status, Form 16A), `Expense` |
| Tax | `TaxFiling` (a deadline marked filed or paid), `FyPlan` (estimated tax for advance tax) |
| Reminders | `Notification` (one row per reminder, with a stable key) |
| Affiliates | `AffiliateProgram`, `AffiliateLink`, `LinkClickDay`, `AffiliateEarning` |
| Media kit | `SocialProfile`, `RateCardItem`, `Inquiry` |

### 3.5 Security

- Every query is scoped to the current workspace; every write checks the role.
- Tables are outside Supabase's exposed schema, so the public anon key can't read them.
- Sign-in uses a one-time code rather than a magic link, because email scanners open links and burn them.
- The dev-only sign-in works only when Supabase isn't configured and the build isn't production.
- Sign-in redirects only go to same-site paths (`src/lib/safe-next.ts`), which blocks open redirects.
- The cron endpoint needs `Authorization: Bearer CRON_SECRET`. The Razorpay webhook and checkout
  are verified with HMAC signatures.
- Every public URL a user enters must be http(s), which blocks `javascript:` links.
- Media-kit inquiries are protected by a honeypot, a minimum fill time, rate limits by hashed IP and
  by email, and optional Turnstile. Raw IPs are never stored.
- CSV exports prefix cells that start with `= + - @`, so a spreadsheet can't run them as formulas.
- Security headers on every response: HSTS, `X-Frame-Options: DENY`, `nosniff`, a strict Referrer-Policy,
  and a Permissions-Policy that allows payments only for Razorpay checkout.
- Sign-out is POST only, so a prefetch or an image can't log you out.

### 3.6 The daily job

Vercel Cron calls `/api/cron/daily` at 02:30 UTC (08:00 IST). The job (`src/lib/server/daily-job.ts`):

1. Takes workspaces in batches of 20, starting with the ones least recently processed, within a
   four-minute budget. Anything left over is picked up on the next run.
2. For each workspace, re-syncs its reminders and records that it ran. A failure in one workspace
   doesn't block the rest.
3. Sends the email digest, when email is configured, the workspace has reminders and its plan
   includes digests. Each member gets one per day at most (weekly members only on Mondays).
4. Keeps the free Supabase project awake, because the job touches the database every day.

Reminders also re-sync on page load if the last sync is more than 10 minutes old, so the app is
current even between cron runs.

---

## 4. Site map

```
Public
  /                      Landing page with a live deal calculator
  /c/[handle]            A creator's public media kit + inquiry form
  /l/[slug]              Tracked affiliate short link (redirects)
  /privacy /terms /refunds /contact

Sign-in
  /login                 Email code (or Google, or dev sign-in)
  /auth/callback         Where Google and email links land
  /logout                Sign out (POST)
  /onboarding            Create a workspace (or join an invite)
  /invite/[token]        Accept a team invite

App (signed in)
  Business   /dashboard  /deals  /deals/new  /deals/[id]  /deals/[id]/edit
             /brands  /brands/[id]  /calendar
  Money      /invoices  /invoices/new  /invoices/[id]  /invoices/[id]/edit
             /payments  /tax  /expenses  /reports
  Growth     /affiliates  /media-kit
  Workspace  /reminders  /settings/{profile, business, invoicing, defaults,
             notifications, team, billing, data}

Platform admin
  /admin                 Only for emails in PLATFORM_ADMIN_EMAILS
```

---

## 5. Public pages

### `/`: landing page

A static marketing page. Sections in order:

- **Header:** logo, links to Features, Tax rules, Pricing and FAQ, a theme toggle, and "Sign in" / "Start free".
- **Hero:** "Your brand deals, payments and taxes, in one ledger." beside a **live deal
  calculator**. Enter a deal value, agency fee %, TDS preset and GST type, and the full breakdown
  updates. It uses the same `computeBreakdown` function as the app.
- **The problem:** "45 days", "3 deductions", "11th, 20th, 15th".
- **Features:** nine cards covering deal math, reminders, GST invoices, TDS and Form 168, the tax
  calendar, paste-a-brief, affiliate links, the media kit, and managers and accountants.
- **The morning email:** a preview of the daily digest.
- **India tax rules:** what's built in: CGST+SGST or IGST and SAC 998361, TDS under s.393, Form 168,
  GSTR-1 and 3B dates, the MSME 45-day rule, advance tax and LUT exports.
- **Pricing:** Free and Pro cards. While billing is off it adds "Everything is free while Dulypaid is
  in early access."
- **FAQ**, a final call to action, and the footer (product and legal links, contact email).

### `/privacy`, `/terms`, `/refunds`, `/contact`

The legal pages Razorpay requires. They draw the operator's name, address, grievance officer and
jurisdiction from the `NEXT_PUBLIC_LEGAL_*` settings.

- **Privacy:** written for the DPDP Act 2023. It covers what data is collected and why, the
  processors (Supabase, Vercel, Resend, Razorpay, and the AI provider for brief import only), what's
  public, essential cookies only, retention, user rights, and the grievance officer.
- **Terms:** the service, not tax advice, accounts, acceptable use, plans and payment, liability,
  and governing law.
- **Refunds:** cancel any time; double charges are refunded; first payments are refundable within
  7 days; delivery is online.
- **Contact:** email, business name and address. It's mailto only; there is no contact form.

### 404 page

"Not in the ledger." with links to the dashboard and home.

---

## 6. Sign-in and onboarding

### `/login`

The page has two panels. The left one, desktop only, shows a sample ledger card with the ₹72,000
example. The right one is the form, which works in one of three modes:

- **Email code (Supabase configured).**
  1. Enter your email. Sign-up and sign-in are the same step.
  2. Enter the 6-digit code from the email. "Resend code" unlocks after 60 seconds, and
     "Different email" goes back.
  3. "Continue with Google" appears when Google sign-in is enabled.
- **Dev sign-in.** On a local machine with no Supabase keys, any email signs in.
- **Not configured.** A notice pointing to SETUP.md.

Signed-in visitors are sent on to the app. Errors from `/auth/callback` show as a banner.

### `/onboarding`: "Let's set up your books"

The first run takes one minute:

- **Pending invites** for your email are listed first, each with a **Join** button.
- **Creator name**.
- **Public handle**, used for the media kit at `/c/handle`. It's suggested from the name and
  checked for availability as you type.
- **State**, which decides CGST+SGST vs IGST.
- **GST registered?**
- **Manager / agency fee %**.
- **TDS brands usually deduct**.

**Open my ledger** creates the workspace with you as Owner and opens the dashboard.
`/onboarding?new=1` adds another creator workspace; it's linked from the workspace switcher.

### `/invite/[token]`

Shows "Join {workspace}." and what the role can do, with **Accept and open the workspace**. The
link works once, for 14 days, and only for the email it was sent to; otherwise the page explains
why.

---

## 7. The app shell

Every signed-in page shares this frame.

**Desktop (1024px and wider, and at least 480px tall)**
- One top bar: the logo, a pill navigation with six sections (Home, Deals, Money, Tax, Brands,
  Growth), search, a bell with the unread count, a pink **New deal** button and the avatar.
- Sections with more than one page show their pages as pill tabs under the top bar: Deals (All deals,
  Calendar), Money (Invoices, Payments, Expenses, Reports), Growth (Media kit, Affiliates).
- The **avatar menu** holds the account, the workspace switcher ("Add a creator workspace"),
  Settings, Platform admin (admins only), theme and Sign out.

**Phones and tablets**
- A slim top bar (logo, search, bell, avatar) and a floating ink tab bar at the bottom: Home, Deals,
  a pink **+** for a new deal, Money and More. Read-only members see Tax instead of **+**.
- **More** opens a sheet with every page, Reminders with its unread count, Settings, and the
  **Next payment** card (the next amount due, or an overdue warning).

**Command menu** (⌘K or Ctrl+K, or `/`)
- **Search:** deals, brands and invoices, as you type.
- **Create:** new deal, new invoice, record a payment, add a brand, add an expense.
- **Go to:** any page.
- **Preferences:** switch theme.
- Press **N** anywhere to start a new deal.

**Loading and errors:** pages show skeletons while loading. An error page offers "Try again" and
shows a reference code.

---

## 8. Business

### `/dashboard`: Overview

- **Greeting** by time of day in India ("Good afternoon, Aanya.") and a one-line status, for
  example "8 brand deals on the books this year · 1 overdue · 1 due this week".
- **Quick actions:** Record payment, New deal.
- **Setup checklist,** until done: add business details, add bank or UPI, add your first deal,
  issue your first invoice.
- **KPI tiles** for the financial year: Locked deal value, Net receivable (after agency fee and
  TDS), Received (with TDS to claim), and Outstanding (with the overdue count).
- **Needs your attention:** the most urgent reminders.
- **Next up:** the coming two weeks of drafts due, go-lives, payments due and tax deadlines.
- **Money in, month by month:** a chart of received against invoiced across the year, with hover details.
- **Pipeline:** count and value per stage, linking to the board.
- **Top brands this year.**

### `/deals`: the deals ledger

- **Two views:**
  - **Ledger** (a table).
  - **Pipeline** (a board by stage, with a "Move to" menu on each card).
- **Search** by brand or campaign, and a **financial-year** filter.
- **Tabs with counts:** All, Not invoiced, Awaiting payment, Due soon, Overdue, Partially paid,
  Paid, Pipeline.
- **Table columns:**
  - Brand and campaign, with platform icons.
  - Stage.
  - Locked value.
  - Net receivable.
  - Invoiced date.
  - Payment due, with a "+45d" terms chip and "overdue by N days".
  - Received.
  - Outstanding.
- When the list is narrow (phones, and tablets beside the sidebar), the table becomes stacked cards.

### `/deals/new` and `/deals/[id]/edit`: the deal form

The form is on the left; a **live breakdown card** on the right updates as you type.

- **Paste the brand's email** (AI, Pro, new deals only).
  - Paste a brief, and the brand, fee, platforms, deliverables, dates, terms and exclusivity are
    filled in for you to check.
  - Nothing is saved until you add the deal.
- **The deal:**
  - Brand: type to search your brands, or a new brand is created.
  - Campaign, stage, booked date and platforms.
- **Money:**
  - Locked deal value. Amounts accept shorthand like "1.5L" or "85k".
  - Agency fee %, and how it works: "Agency keeps its cut" or "I pay the agency".
  - Agency name.
  - TDS preset: professional 10%, technical 2%, contract 1% or 2%, commission 2%, barter 10%,
    none, or custom.
  - GST: automatic, same state, other state, export or none.
  - Barter deal switch.
- **Payment terms:** pays within N days (15, 30, 45 or 60 quick buttons), counted from go-live or
  from the invoice; expected go-live; brief or contract link; exclusivity and usage-rights end dates.
- **Deliverables** (new deals): quantity, type, platform, draft due, goes live.
- **Notes.**

### `/deals/[id]`: the deal page

- **Header:**
  - Brand, stage, payment status and platforms.
  - Actions: Edit, Record payment, Create invoice, and a menu with Move to stage, Mark as lost
    (with a reason) and Delete.
  - Deals with payments or issued invoices can't be deleted; mark them Lost or Closed instead.
- **Money strip:** Invoiced, Received, TDS deducted, Outstanding.
- **Breakdown card:** deal value → agency fee → TDS → **net receivable**; GST shown separately;
  **expected in bank**.
- **Deliverables:**
  - "2 of 3 live".
  - Change each one's status inline: Not started, Drafting, Submitted, Changes asked, Approved, Live.
  - Edit its dates and live link.
  - Changing a status stamps today's date.
- **Invoices** for the deal, including drafts and cancelled ones.
- **Payments** received, including advances before any invoice.
- **Files** (Pro, needs storage): attach contracts and briefs up to 25 MB, then download or delete.
- **Activity:** a timeline of everything that happened: created, edited, issued, paid, stage moves.
- **Side panel:** terms (due or expected date, go-live, TDS, GST, agency, exclusivity), brand
  details and contact, notes.

**Stages move on their own** as work happens:
- Once any deliverable has started, the deal moves to **In production**.
- When all deliverables are live, it moves to **Delivered**.
- When delivered and every invoice is paid, it moves to **Closed**.
- If money is owed again, a closed deal reopens.

### `/brands` and `/brands/[id]`

- **List:** a card per brand or agency with state, last deal, Booked, Owed, and Pays in (average
  days to pay); search; Add brand. The header names the slowest payer.
- **Brand form:** name, brand or agency, legal name, GSTIN (validated; a valid GSTIN fills in the
  state), state (including "Outside India" for exports), payment terms, billing address, PAN,
  website, industry, notes, and "Show on my media kit".
- **Brand page:**
  - Deals, Booked, Owes you, Pays in.
  - Every deal with the brand.
  - Billing details.
  - **Contacts.** One contact is the billing contact, who receives invoices and reminders.
  - Edit, Archive (a brand with history is archived, not deleted), Restore, New deal.

### `/calendar`

- A month grid (Monday to Sunday) with **Prev / Today / Next**, plus a "This month, in order" list.
- Colour-coded events:
  - Draft due.
  - Goes live.
  - Payment due.
  - Payment late.
  - Paid.
  - Tax deadline.
  - Exclusivity ends.
- On phones each day shows coloured dots; on wider screens, linked chips.

---

## 9. Money

### `/invoices`

- **List:** search by number or brand, a financial-year filter, and tabs (All, Drafts, Awaiting,
  Due soon, Overdue, Partially paid, Paid, Cancelled).
- **Each row:** number, brand and campaign, dates, total, status.
- **Header totals:** invoiced, GST in it, and what's still to collect.

### `/invoices/new` and `/invoices/[id]/edit`: the invoice form

- **Filled in from the deal** (opened from a deal):
  - Bill-to brand.
  - The amount not yet invoiced.
  - The description.
  - GST and TDS rates.
  - The due date, from go-live or the invoice date plus terms.
- **"Before you can issue this":** lists missing business details (legal name, address, state,
  GSTIN) with a link to fix them.
- **Bill to:** if the brand's state is missing, you can set it right here.
- **Dates:** invoice date and due date, with +15/30/45/60-day buttons.
- **Line items:** description, SAC (default 998361), quantity and rate; add or remove lines.
- **Rates:** GST type and rate, TDS the brand deducts, and notes.
- **Totals panel:** taxable value, CGST+SGST or IGST, total, TDS expected, and expected in bank.
- **Save draft** (no number yet) or **Issue**, which assigns the next number and freezes the details.
  Only drafts can be edited.

### `/invoices/[id]`: the invoice

An on-screen copy of the invoice, with a settlement panel: total, TDS expected, received, TDS
deducted, outstanding, due date, the payments list, and when it was last emailed.

- **Draft:** Edit, Delete, **Issue invoice**, and Preview PDF. A draft more than 30 days old is
  re-dated to today when issued.
- **Issued or sent:**
  - **PDF** download.
  - **Record payment**.
  - **Send to brand** opens a compose box: To (the billing contact), Cc, subject and a pre-written
    message. It sends the PDF attached (Pro, needs email). Without email or Pro you can copy the
    message, open your mail app, or download the PDF and mark it sent.
  - **Payment reminder** (Pro): a polite nudge before the due date, or an overdue note after it.
    For MSME-registered creators the overdue note adds the interest owed so far.
  - **Mark as sent**.
  - **Cancel invoice**, with a reason. Not allowed once a payment is recorded; the number stays used.

**The PDF** (A4):
- Seller details (GSTIN, PAN, Udyam).
- Title: "TAX INVOICE", or "INVOICE" for a bill of supply.
- Number, dates and place of supply.
- Bill-to box with the campaign.
- Line items with SAC.
- Taxable value, CGST/SGST or IGST (or IGST 0 under LUT), and the total with a double rule.
- A PAID stamp when settled.
- The amount in words, Indian style.
- A TDS box with the net payable and a Form 16A request.
- Bank and UPI details.
- Notes, the LUT declaration (exports), and the MSME 45-day notice.
- Signatory.

### `/payments`

- **KPI tiles:** Outstanding, Overdue, Next 30 days (expected in bank), Received this year (with TDS).
- **Cash-flow forecast:** a "Late" column plus the next 8 weeks of expected bank credits, after
  TDS. Hover a column to see the brands.
- **Receivables:** every unpaid invoice, with tabs All open, Overdue, Due soon and Later; shows
  days late or days to go.
- **Received:** every payment this year, with brand, invoice, amount credited, TDS, mode and
  reference; edit or delete each one.
- **Record payment** dialog:
  - Which invoice it's for.
  - Amount credited to the bank: prefilled with what's left after TDS.
  - TDS deducted, received date, mode (bank transfer, UPI, cheque, cash, PayPal, other) and
    UTR or reference.
  - A live "Left on this invoice after this" line.
  - Recording a payment updates the invoice, can close the deal, and clears the reminder.

### `/tax`: Tax & GST

Pick a financial year. The header shows the next deadline and how many past ones aren't marked
filed. There are four tabs.

- **Deadlines:**
  - Every GST and income-tax deadline for the year, generated from the workspace settings.
    Monthly filers get GSTR-1 on the 11th and GSTR-3B on the 20th. Quarterly (QRMP) filers get
    GSTR-1 on the 13th, GSTR-3B on the 22nd or 24th by state, and PMT-06 on the 25th. Advance tax
    falls on 15 Jun, Sep, Dec and Mar, and the ITR is due 31 Jul (editable).
  - **Mark filed** records the date, reference (ARN, CPIN or challan) and amount paid.
  - **Undo** removes it.
- **GST:**
  - Taxable value, output GST, input credit (from expenses) and the net estimate.
  - A month-by-month table.
  - A **GSTR-1 CSV** download.
- **TDS:**
  - Every TDS deduction by quarter, with when it should appear in Form 168.
  - Mark each one "Shows in Form 168", "Amount differs / missing" or "Not checked yet", and tick
    the Form 16A certificate when received.
- **Advance tax:**
  - Enter the year's estimated tax (and whether you're on the presumptive scheme).
  - See each instalment's cumulative amount, what's still to pay, and mark it paid.

### `/expenses`

- **Expense fields:** vendor, date, category (equipment, software, production, travel, team,
  marketing, office, professional, other), linked campaign, total paid, GST in it (with an
  "18% included? Fill it in" helper) and what it was for.
- **On the page:** a list with search and a year filter, a by-category breakdown, and a CSV download.
- GST on expenses feeds the input credit on the Tax page; linked expenses show campaign costs.

### `/reports`

- **KPI tiles:** Gross receipts (invoiced, barter and affiliate income), Expenses, Profit before
  tax (an estimate), TDS credit.
- **Breakdowns:** income by month (chart), by brand, by platform, by quarter.
- **CA pack:** CSV downloads for invoices, GSTR-1, payments, expenses, deals and affiliate
  earnings, plus a link to the GST summary.

---

## 10. Growth

### `/affiliates`

KPI tiles: Paid this year, Approved, Pending, Clicks in 14 days.

- **Links:**
  - Each tracked short link `dulypaid.in/l/slug` shows its destination, coupon code, program,
    a 14-day click sparkline and all-time clicks, with Copy.
  - Create with a title, destination URL, optional custom slug, coupon and program, and "Show on
    my media kit".
  - Clicks are counted after the redirect, skipping bots and link previews (WhatsApp, Slack and
    the like).
- **Earnings:** log commission by program and month, with orders and a status (Pending, Approved,
  Paid, Rejected). Approved and paid earnings count as income in Reports.
- **Programs:**
  - Networks: Amazon, Flipkart, Myntra, AJIO, Nykaa, EarnKaro, Cuelinks, Wishlink, Impact, brand
    direct, other.
  - Each program has its commission, cookie window, payout threshold (with how far you are from
    it) and a dashboard link.

### `/media-kit`: the editor

- **Profile:**
  - The **public page** switch, off until you turn it on.
  - Display name and handle.
  - Bio, niches, languages, location, collab email, photo URL.
- **Audience:** a profile per platform with followers, average views and engagement.
- **Rate card:** "from ₹X" items per platform, or "On request".
- **Brands I've worked with:** pick which brands appear.
- **Inquiries:** recent leads from the page, each linking to its deal.
- **Header buttons:** Copy link and View page.

### `/c/[handle]`: the public media kit

The page a creator puts in their bio. It shows:
- The photo, name, location, languages and total followers.
- Niches and the bio.
- An audience card per platform.
- The rate card.
- Brands they've worked with.
- "Shop my favourites", with tracked links and coupon codes and an affiliate disclosure.
- An **inquiry form**: name, work email, brand, budget range and campaign details.

**What happens when a brand sends an inquiry:**
1. The brand is matched or created (with the sender as a contact).
2. An **Inbound** deal is created with the workspace defaults.
3. The inquiry and activity are logged.
4. A "New inquiry from your media kit" reminder is created.
5. The owner and managers get an email whose reply-to is the brand.

The page also has its own share image: name, niches and follower total.

### `/l/[slug]`: short-link redirect

Sends the visitor to the destination and counts the click in the background. Archived or unknown
links go to the home page.

---

## 11. Workspace

### `/reminders`: "Nothing slips through."

- **Tabs:** Unread, All, Overdue, Payments, Tax & GST, Campaigns.
- **Each reminder** has a severity, a link to open the thing it's about, and a ✓ to mark it read.
  Tax reminders have **Mark filed** right there.
- **Mark all read** works per tab. Read state is shared across the workspace.
- **Email digest card:** your digest setting, and **Send me today's** to preview it.

### `/settings`

| Page | What you set |
| --- | --- |
| **Profile** | Your name (your sign-in email is shown) |
| **Business** | Legal name, PAN, address, state, phone, billing email; GST registered → GSTIN and monthly or quarterly (QRMP) filing; Udyam/MSME → Udyam number. A valid GSTIN fills in the state, and its state must match. |
| **Invoicing** | Number prefix, next number this year (with a preview), SAC code, signatory, bank account, IFSC, bank and branch, UPI ID, default invoice note |
| **Deal defaults** | Agency fee % and name, fee mode, TDS preset, GST rate, payment terms and what they count from, reminder lead days, RBI bank rate (for MSME interest), ITR due date, advance-tax reminders on or off |
| **Notifications** | Email digest: every morning, Mondays only, or off (per person) |
| **Team** | People and roles; invite by email (the link is also shown to copy, valid 14 days); change roles; remove members; revoke invites. The last owner can't be removed or demoted. |
| **Billing** | Plan and status (early access, Pro, comp, renews or ends on), upgrade to Pro monthly or yearly through Razorpay checkout, cancel at period end |
| **Data** | Download everything as JSON, invoices and payments as CSV; leave the workspace; delete it forever (type the handle to confirm; removes stored files too) |

---

## 12. Platform admin

`/admin` is for the emails in `PLATFORM_ADMIN_EMAILS`; anyone else gets a plain 404.

- **Tiles:** Users, New this week, Active this week, Workspaces, and estimated MRR.
- **Workspace table:** name and public page, owner email, created, last seen, deal, invoice and
  team counts, and plan.
- **Comp Pro:** give a workspace free Pro for 30 days, 90 days or a year, or remove it. Useful for
  first users.

---

## 13. API and system routes

| Route | What it does |
| --- | --- |
| `GET /api/invoices/[id]/pdf` | The invoice PDF, inline, or downloaded with `?download=1` |
| `GET /api/export/[kind]?fy=` | CSV export: `deals`, `invoices`, `gstr1`, `payments`, `expenses`, `affiliate`. Opens cleanly in Excel. |
| `GET /api/export-all` | Everything in the workspace as one JSON file |
| `GET /api/files/[id]` | Redirects to a 60-second signed download link for a deal file |
| `GET /api/cron/daily` | The daily job (needs `CRON_SECRET`) |
| `POST /api/billing/webhook` | Razorpay subscription events, signature-checked |
| `GET /l/[slug]` | Affiliate short-link redirect |
| `/auth/callback`, `/logout` | Sign-in landing, sign-out |
| `/robots.txt`, `/sitemap.xml` | Search engines see the landing page, legal pages and public media kits only |
| `/manifest.webmanifest`, icons, share images | Installable web app, favicons, generated share images |

---

## 14. Rules the whole app shares

### 14.1 Deal money math (`src/lib/finance.ts`)

```
A   locked deal value (before GST)
F   agency fee = A × fee %
    "Agency keeps its cut": taxable = A − F      "I pay the agency": taxable = A
TDS = taxable × TDS %                  (on the value before GST)
GST = taxable × GST %                  (CGST + SGST half each in-state, IGST across states,
                                        0 for exports under LUT or when not registered)
Invoice total        = taxable + GST
Expected in bank     = invoice total − TDS
Net receivable       = taxable − TDS   (minus F as well in "I pay the agency" mode)
```

Example: ₹1,00,000, 20% fee, 10% TDS, 18% GST → fee ₹20,000, taxable ₹80,000, TDS ₹8,000,
**net ₹72,000**, GST ₹14,400, **invoice ₹94,400**, **bank ₹86,400**. This is a unit test.

### 14.2 Payment status

- An invoice is **settled** by what reached the bank plus the TDS deducted.
- It is **Paid** when ₹1 or less is outstanding.
- Otherwise it is **Overdue** after its due date, **Due soon** within the reminder lead days
  (default 5), **Partially paid** if anything is settled, or else **Awaiting payment**.
- A deal shows its most urgent invoice's status, or **Not invoiced**.

### 14.3 Invoices

- **Numbers:** `PREFIX/26-27/001`, gapless and never reused within a financial year. They're
  assigned only when an invoice is issued, inside a database transaction.
- **Statuses:** Draft → Issued → Sent, or Cancelled.
- **Supply type is chosen automatically:**
  - Not GST-registered → bill of supply.
  - Brand outside India → export (0% under LUT).
  - Same state (or unknown) → CGST + SGST.
  - Different states → IGST.

### 14.4 Reminders (`src/lib/reminders.ts`)

Reminders are computed from the data, not entered by hand. Each has a stable key, so re-runs never
duplicate them. When the condition clears they resolve themselves; if it comes back they reopen.

| Reminder | When it appears | Tab |
| --- | --- | --- |
| Payment overdue by N days (+ MSME interest so far) | The day after an unpaid invoice's due date | Overdue |
| Payment due today / in N days | Within the lead days (default 5) before due | Payments |
| Content is live. Raise the invoice | All deliverables live, no invoice, 2+ days after go-live | Payments |
| Draft submission due / late | Draft due within 3 days, or late | Campaigns |
| Awaiting brand approval | Submitted 3+ days ago, not approved | Campaigns |
| Goes live today / tomorrow | Approved, go-live is today or tomorrow | Campaigns |
| Exclusivity ends | Within 7 days | Campaigns |
| New inquiry from your media kit | A brand used the inquiry form | Campaigns |
| TDS deposit confirmation pending / mismatch | TDS recorded, not confirmed, 7 days after the brand's quarterly TDS return date | Tax & GST |
| GSTR-1, GSTR-3B, PMT-06, advance tax, ITR | 10 days before (advance tax 15, ITR 30); stays while late; disappears once marked filed | Tax & GST |

### 14.5 MSME interest

For Udyam-registered creators, an overdue invoice earns compound interest with monthly rests at
three times the RBI bank rate (a setting, default 6.25% since RBI's 4 Dec 2026 policy, so 18.75% a
year). It appears in overdue
reminders, payment-reminder emails and the invoice's MSME notice.

### 14.6 Emails Dulypaid sends

| Email | When | To | Plan |
| --- | --- | --- | --- |
| Sign-in code | Signing in | The user (sent by Supabase through Resend) | All |
| Daily or weekly digest | 08:00 IST from the daily job | Each member who hasn't turned it off | Pro |
| Invoice with PDF | "Send to brand" | Brand contacts, Cc you | Pro |
| Payment reminder | "Payment reminder" on an invoice | Brand contacts, Cc you | Pro |
| Team invite | Inviting someone | The invitee | All (Free plan has no team seats) |
| New inquiry | Media-kit inquiry form | Owners and managers | All |

### 14.7 Plans

| | Free | Pro: ₹299/month or ₹2,999/year (+ GST) |
| --- | --- | --- |
| Open deals (inbound, closed and lost don't count) | 10 | Unlimited |
| Invoices issued per month | 3 | Unlimited |
| Team members | Owner only | Unlimited |
| Affiliate links | 5 | Unlimited |
| Email digest, invoice email, payment reminders | – | ✓ |
| AI brief import | – | ✓ |
| File attachments | – | ✓ |
| Reminders, tax calendar, TDS tracker, media kit, exports | ✓ | ✓ |

- Until Razorpay is configured every workspace is in **early access** with all Pro features.
- A platform admin can **comp** Pro to a workspace.
- A lapsed subscription keeps Pro for 3 days' grace.
- Prices live in `src/lib/plans.ts`.

### 14.8 Roles

| Role | Can do |
| --- | --- |
| **Owner** | Everything, including team, billing and deleting the workspace |
| **Manager** | Deals, brands, invoices, payments, expenses, affiliates, media kit, tax filings, settings. No team or billing. |
| **Accountant** | Reads everything, exports, marks returns filed and TDS confirmed |
| **Viewer** | Read only (including exports) |

### 14.9 Responsive and accessible

- Every page works from 360px phones to wide desktops. The sidebar becomes an icon rail and then
  a slide-in menu; tables become cards; lists switch layout by their own width.
- Light and dark themes throughout.
- Built and checked to WCAG 2 AA with axe-core:
  - Contrast on every surface.
  - Labelled controls.
  - Keyboard focus that moves into dialogs and returns to the button that opened them.
  - Keyboard-scrollable tables.
- Native date and select controls, for the best experience on phones.

---

## 15. Not built yet

These came up while documenting and aren't in the product today:

- Instagram and YouTube stats sync. Follower counts are entered by hand for now.
- Foreign-currency deals, e-invoicing (IRN), WhatsApp reminders, automatic bank reconciliation, a
  native mobile app.
- Duplicating an invoice, and credit notes.
- A UPI QR code on the invoice PDF.
- Receipt uploads on expenses.
- Drag and drop on the deal board (use the "Move to" menu).
- A contact form on `/contact` (email only).
