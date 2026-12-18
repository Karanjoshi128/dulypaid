# Dulypaid UI → "Studio" (D4) port plan

Source of truth for the look: Figma file "Dulypaid — UI Drafts (5 directions)", page
**D4 · Studio (creator-native)** (https://www.figma.com/design/62MUSCWtotqryeJdtnVHjh).
Five frames: Landing, Dashboard (deal board), Deal detail, Phone · Today, Phone · Media kit.

Studio is warm and creator-native: cream paper, ink, hot pink and marigold; Fraunces
display type with Plus Jakarta Sans for everything else; chunky rounded cards; "pop"
cards with a hard ink offset shadow; brand monograms as pastel tiles; plain-English
money sentences ("₹1,38,240 is on its way this month. One brand is late.").

The app is token-driven (`src/app/globals.css` + `src/components/ui/*` + `src/components/bits.tsx`),
so most screens change through the design system. A handful of screens get rebuilt.

## 1. Design language

### Colour tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#fbf3e8` cream | `#18110c` | page |
| `--canvas` | `#f4e8d8` | `#120c08` | board columns, wells |
| `--card` | `#fffdf9` | `#221912` | cards |
| `--foreground` | `#25170e` ink | `#fbefe2` | text, ink buttons, pop borders |
| `--muted-foreground` | `#6f5f53` | `#bba897` | secondary text (≥5:1 everywhere) |
| `--border` | `#ecdcc8` | `rgb(255 240 225 / 10%)` | hairlines |
| `--brand` | `#ff4f8b` pink | `#ff5c95` | primary CTA fill, accents |
| `--brand-foreground` | `#25170e` | `#1a0f0a` | text on pink (white on pink fails: 3.1:1) |
| `--brand-ink` | `#c2185b` | `#ff8db5` | pink text on cream/card |
| `--mari` | `#ffb21e` | `#ffbe3d` | marigold "you keep" cards; text on it is always ink |
| `--lilac` | `#b9a6ff` | `#9d88ff` | content/calendar accents, stickers |
| `--teal` | `#0fa39a` | `#2fc4b9` | "pay" dots |
| `--late` / `--late-ink` | `#e0452a` / `#ad2b16` | `#ff6a50` / `#ff9a87` | overdue |
| `--due` / `--due-ink` | `#ffb21e` / `#8a5a00` | `#ffbe3d` / `#ffcf70` | due soon |
| `--paid` / `--paid-ink` | `#12a06a` / `#0b6e4b` | `#2fc489` / `#6fe0b0` | paid |
| `--sent` / `--sent-ink` | `#6d5ce8` / `#4b3cc4` | `#8f80ff` / `#b7acff` | awaiting |
| `--tax` / `--tax-ink` | `#8b6cff` / `#5a3fc0` | `#a990ff` / `#cbb9ff` | tax |
| `--pop` | `#25170e` | `#000` | hard offset shadow colour |

All `*-ink` and muted text pass 4.5:1 on background, card, canvas and muted in both modes
(checked with the WCAG script, 18 Dec 2026). Text on `--brand`, `--mari` and the WhatsApp
green is always ink, never white.

### Type
- Display: **Fraunces** (opsz, 600, italic for accents) → `--font-display`, used by `.headline`,
  `.display`, card titles, big money, the wordmark. Italic accent spans colour with `--brand-ink`
  or `--late-ink`.
- Text: **Plus Jakarta Sans** 400–800 → `--font-sans`. Labels are bold sans, not mono.
- Money: `.figure` = Plus Jakarta Sans, tabular figures, 600 (tables line up). `.figure-display`
  = Fraunces for hero numbers and card amounts.
- Geist Mono stays only for invoice numbers, codes, GSTIN/PAN (`font-mono`).

### Shape and components
- Radius base 1rem: cards 22px (`rounded-xl`), buttons 14px, small buttons 11px, pills full.
- Card: card fill + 1.5px `--border`, no soft shadow.
- `.pop`: 2px ink border + `4px 4px 0 var(--pop)`; used for the one thing that matters most on a
  screen (the late deal, the primary CTA, the "you keep" sticker). Never more than 1–2 per view.
- Buttons: bold (700). `default` = ink fill; `brand` = pink fill + ink text; `outline` = card fill +
  1.5px ink border; `whatsapp` = #25d366 fill + ink text. Heights 40 / 34 (sm) / 46 (lg) / 56 (xl).
- Pills (`StatusPill`, `Badge`): rounded-full, h-6, bold 12px, tinted fill per tone
  (late = late/12% fill + late-ink text, etc.).
- Brand monograms: pastel tile + dark initials from a fixed 8-pair palette (pink, indigo, amber,
  teal, cocoa, olive, sky, taupe), picked by name hash; dark mode flips to deep tile + pastel text.
- Stickers (marketing + empty states only): rotated pop cards in pink / marigold / lilac / WhatsApp green.
- Decoration from the ledger era (ruled paper, red margin rule, grain) is retired; `.stamp` stays
  for settled invoices.

## 2. Shell and navigation

- **Desktop (≥1024px wide and ≥480px tall)**: one top bar, no sidebar.
  Logo (pink tilted "d" tile + Fraunces wordmark) · segmented pill nav
  `Home · Deals · Money · Tax · Brands · Growth` · search (⌘K) · bell with unread dot ·
  pink **New deal** · avatar menu (settings, admin, theme, sign out) · workspace switcher.
- **Section tabs**: sections with sub-pages show a second row of pill tabs under the top bar:
  Deals = All deals · Calendar; Money = Invoices · Payments · Expenses · Reports;
  Growth = Media kit · Affiliates. Reminders live behind the bell; Settings behind the avatar
  (it keeps its own settings nav).
- **Phone and tablet (<1024px)**: slim top bar (logo, workspace, bell) and a floating ink tab bar
  at the bottom: Home · Deals · (+ New deal, pink) · Money · More. "More" opens a sheet with every
  destination, the next-payment card, theme and sign out. Read-only roles get Tax instead of +.
- Content width: max 1320px, page padding 32px desktop / 16px phone; bottom padding clears the tab bar.

## 3. Screens

| Screen | Change |
|---|---|
| **Dashboard** `/dashboard` | Rebuilt as D4: date line, Fraunces money sentence ("₹X is on its way this month." + italic "N brand(s) late." or "Nothing is late."), up to 3 action buttons from real data (WhatsApp nudge for the most-late brand, invoice the oldest uninvoiced delivered deal, the next tax deadline), month calendar card with late/pay/content dots, then the deal board: Talking · Creating · Live, not paid · Paid, each with brand cards. Lower sections keep the FY chart and attention list, restyled. |
| **Deals** `/deals` | Board cards become D4 brand cards (monogram tile, brand, deal title, Fraunces amount, status pill; the late one gets `.pop`). Board columns on `--canvas`, "Live, not paid" column tinted pink. Table view restyled by tokens. |
| **Deal detail** `/deals/[id]` | Brand-tinted header band with big monogram, stage + late pills, Fraunces title, Invoice + WhatsApp nudge actions. Left: "Your ₹X, sliced" donut (you keep / agency / TDS) with "Lands in your bank" ink card; "Where it stands" 5-step tracker (Booked, Content live, Invoice sent, Due, Paid) with the MSME interest line. Right: "What you made" (deliverables), "The fine print" (terms), files. |
| **Landing** `/` | D4 hero: pink eyebrow pill, Fraunces "You make the content. / We make sure you *get paid.*", subcopy, pink pop CTA + outline CTA, floating stickers (late deal card, WhatsApp reminder, "You keep ₹72,000" marigold card, lilac "45 days? Hum yaad dilayenge.", received card). Remaining sections restyled to tokens. |
| **Media kit** `/media-kit` + public `/c/[handle]` | Public page as the D4 phone kit: pink→marigold header, big monogram, name in Fraunces, niche line, stat tiles, rates list, PDF + WhatsApp buttons, inquiry form. Editor restyled to tokens. |
| **Login / onboarding** | Auth shell on cream with a sticker collage panel; forms restyled by tokens. |
| Everything else | Inherits the design system. Spot-fix anything that hard-codes the old look (mono labels, ruled paper, vermilion). |

## 4. Phases

1. **Design system**: fonts in `layout.tsx`; tokens + utilities in `globals.css`; `button`, `badge`,
   `card`, `input`/`select`/`textarea`, `StatusPill`, `BrandMonogram`, `PageHeader`, `Section`,
   `EmptyState`, logo. Build passes.
2. **Shell**: top bar, section tabs, phone tab bar + More sheet; delete the sidebar layout.
3. **Screens** (parallel, separate files): dashboard · deals board + deal detail · landing + auth
   + onboarding · media kit editor + public page.
4. **Verification**: `pnpm lint`, `pnpm test`, `pnpm build`; Playwright page audit (every route,
   light + dark, 360/390/768/1024/1440), interaction audit (every dialog/menu/sheet), validation
   audit; contact sheets reviewed by eye; final pass on `next start`.

## 5. Acceptance

- No axe violations, no horizontal overflow, no clipped text, at every width in both themes.
- Every interactive element keeps a visible focus ring; tab bar and nav are keyboard reachable.
- Money figures line up in tables; no number wraps.
- Dark mode is designed, not inverted: pop shadows, pastel monograms and tinted pills checked.
- Nothing in the data layer changes. No new dependencies besides the two Google fonts
  (served by `next/font`, self-hosted at build).

## 6. As built (18 Dec 2026)

Everything above is in place. Where the build differs from the drafts, and why:

- **Deals board** (`/deals?view=board`) keeps one column per stage, because "Move to" sets the stage.
  The dashboard has D4's four-lane board (Talking · Creating · Live, not paid · Paid).
- **Brand tints** come from a hash of the brand name (8 pastel pairs), so a brand's colour can differ
  from the mock-up (Glowkind is lilac, not pink).
- **WhatsApp nudge** (deal page and dashboard) opens `wa.me` with the same reminder text the invoice
  page emails (`nudgeDraft`). With a saved phone on the brand contact it opens that chat; without
  one WhatsApp asks who to send it to. Writers only. Helper: `src/lib/whatsapp.ts`.
- **Public media kit:** there is no PDF route, so the D4 "Rate card PDF" slot is "Email <name>" (when a
  collab email is set). The green button shares the kit link on WhatsApp; a "message me on
  WhatsApp" button would need an opt-in public phone field (schema change).
- **Hero accent:** "get paid." on the landing uses `#f23d7e` (3.3:1 on cream) because the brand pink
  is 2.8:1, under the 3:1 minimum for large text.
- **Share images** fetch Fraunces and Plus Jakarta Sans from Google Fonts when they render and fall
  back to the built-in font if that fails.
- **Free-plan line** says "Free for up to 10 open deals at a time. No card.", which matches the plan
  limit (the mock-up said "your first 10").
- `Button render={<Link/>}` now renders a plain link with button styling, so links keep their link
  role for screen readers.
