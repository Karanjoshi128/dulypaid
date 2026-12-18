// Product mockups for the landing page: real Studio components with example
// data, sized for reading (nothing under 12px). Decorative, so aria-hidden; the
// section copy says what each one shows.

import QRCode from "qrcode";
import { Bell, Check, CheckCheck, Download, Landmark, Mail, MessageCircle, Smartphone } from "lucide-react";
import { StatusPill } from "@/components/bits";
import { LogoMark } from "@/components/brand/logo";
import { SAMPLE_DEAL } from "@/components/marketing/stickers";
import { APP_DOMAIN } from "@/lib/brand";
import { formatINR } from "@/lib/money";
import { msmeInterest } from "@/lib/msme";
import { cn } from "@/lib/utils";

const B = SAMPLE_DEAL;

/** QR of the site itself: scanning a mockup must never pay a real UPI ID. */
async function siteQr(): Promise<string> {
  return QRCode.toString(`https://${APP_DOMAIN}`, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "L",
    color: { dark: "#25170e", light: "#00000000" },
  });
}

export function ExampleTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "bg-background/90 text-muted-foreground rounded-full border-[1.5px] px-2.5 py-0.5 text-xs font-bold backdrop-blur",
        className,
      )}
    >
      Example data
    </span>
  );
}

function Tile({ label, tint, className }: { label: string; tint: string; className?: string }) {
  return (
    <span className={cn("tint-bg grid size-9 shrink-0 place-items-center rounded-[11px] text-xs font-extrabold", tint, className)}>
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Hero: the brand's pay page, the WhatsApp nudge, and the moment it lands.

export async function PayPageCard({ className }: { className?: string }) {
  const qr = await siteQr();
  return (
    <div aria-hidden className={cn("bg-card text-card-foreground pop w-[22rem] max-w-full rounded-[26px] p-5 select-none", className)}>
      <div className="flex items-center gap-2.5">
        <Tile label="AK" tint="tint-0" />
        <div className="min-w-0">
          <div className="text-sm leading-tight font-bold">Aanya Kapoor</div>
          <div className="text-muted-foreground text-xs font-semibold">Invoice AK/26-27/003 · to Glowkind</div>
        </div>
      </div>
      <div className="mt-4 text-sm font-bold text-late-ink">Overdue by 13 days</div>
      <div className="figure-display text-[2.5rem] leading-none tracking-[-0.03em]">{formatINR(B.bankCredit)}</div>
      <div className="text-muted-foreground mt-1.5 text-xs leading-snug font-semibold">
        Total {formatINR(B.invoiceTotal)}, less {formatINR(B.tds)} TDS
      </div>
      <div className="bg-background mt-4 flex items-center gap-4 rounded-2xl p-3">
        <div className="size-[5.5rem] shrink-0 rounded-xl bg-white p-2 ring-1 ring-black/5 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
        <div className="min-w-0 text-sm">
          <div className="flex items-center gap-1.5 font-bold">
            <Smartphone className="size-4" /> Pay by UPI
          </div>
          <div className="text-muted-foreground mt-1 text-xs leading-snug font-semibold">Amount and invoice number fill in for you.</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-bold">
        <span className="bg-background flex items-center justify-center gap-1.5 rounded-xl py-2.5">
          <Landmark className="size-3.5" /> Bank details
        </span>
        <span className="bg-background flex items-center justify-center gap-1.5 rounded-xl py-2.5">
          <Download className="size-3.5" /> PDF
        </span>
      </div>
    </div>
  );
}

export function WhatsAppPhone({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div aria-hidden style={style} className={cn("pop w-[17.5rem] max-w-full overflow-hidden rounded-[34px] bg-[#efe7dc] select-none dark:bg-[#2a2018]", className)}>
      <div className="flex items-center gap-2.5 bg-[#0b6e4b] px-4 pt-5 pb-3 text-white">
        <Tile label="RM" tint="tint-3" className="size-8 rounded-full" />
        <div className="min-w-0">
          <div className="text-sm leading-tight font-bold">Riya · Glowkind</div>
          <div className="text-xs text-white/80">online</div>
        </div>
      </div>
      <div className="space-y-2.5 px-3 py-4 text-[0.8125rem] leading-snug text-[#1b130d]">
        <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-md bg-[#d9fdd3] px-3 py-2 shadow-[0_1px_0_rgb(0_0_0/0.08)]">
          Hi Riya, invoice AK/26-27/003 for the Diwali glow edit was due on 6 Dec. It&apos;s here, with UPI and bank details:
          <span className="mt-1 block font-bold text-[#0b6e4b]">{APP_DOMAIN}/i/k7Qp…</span>
          <span className="mt-0.5 flex items-center justify-end gap-1 text-xs text-[#5b6b60]">
            10:02 <CheckCheck className="size-3.5 text-[#34b7f1]" />
          </span>
        </div>
        <div className="max-w-[80%] rounded-2xl rounded-tl-md bg-white px-3 py-2 shadow-[0_1px_0_rgb(0_0_0/0.08)]">
          So sorry, it was stuck with finance. Releasing it today!
          <span className="mt-0.5 block text-right text-xs text-[#5b6b60]">10:09</span>
        </div>
      </div>
    </div>
  );
}

export function OpenedToast({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div aria-hidden style={style} className={cn("bg-card text-card-foreground pop-sm flex w-[16.5rem] items-center gap-3 rounded-[18px] p-3 select-none", className)}>
      <span className="bg-foreground text-background grid size-9 shrink-0 place-items-center rounded-full">
        <Bell className="size-4" />
      </span>
      <div className="min-w-0 text-[0.8125rem] leading-snug">
        <span className="font-bold">Glowkind</span> opened your invoice
        <div className="text-muted-foreground text-xs font-semibold">2 minutes ago</div>
      </div>
    </div>
  );
}

export function LandedSticker({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div aria-hidden style={style} className={cn("pop bg-mari w-[15rem] rounded-[20px] px-4 py-3.5 text-[#25170e] select-none", className)}>
      <div className="flex items-center gap-1.5 text-sm font-extrabold">
        <span className="grid size-5 place-items-center rounded-full bg-[#25170e] text-[#ffb21e]">
          <Check className="size-3.5" strokeWidth={3.2} />
        </span>
        Paid · landed in your bank
      </div>
      <div className="figure-display mt-1 text-[2rem] leading-none">+{formatINR(B.bankCredit)}</div>
      <div className="mt-1 text-xs font-bold">+ {formatINR(B.tds)} TDS to claim</div>
    </div>
  );
}

/** The creator's side of the pay page: the link to share, and what the brand did with it. */
export function BrandLinkMock({ className }: { className?: string }) {
  const feed = [
    { icon: <Check className="size-4" strokeWidth={3} />, tone: "bg-paid text-paid-ink", who: "Glowkind", what: "says it's paid", sub: "UTR 4021 7788 1930 · check your bank", when: "10:41" },
    { icon: <Bell className="size-4" />, tone: "bg-foreground text-background", who: "Glowkind", what: "opened your invoice", sub: "Third time this week", when: "10:03" },
  ];
  return (
    <div aria-hidden className={cn("bg-card text-card-foreground pop w-[24rem] max-w-full rounded-[26px] p-5 select-none", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-bold">Brand link</div>
        <span className="text-muted-foreground text-xs font-bold">Invoice AK/26-27/003</span>
      </div>
      <div className="bg-background mt-3 flex items-center justify-between gap-2 rounded-2xl py-2.5 pr-2.5 pl-3.5">
        <span className="figure truncate text-sm font-bold">{APP_DOMAIN}/i/k7Qp9xL2…</span>
        <span className="bg-card shrink-0 rounded-lg border-[1.5px] px-2.5 py-1 text-xs font-bold">Copy</span>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs font-bold">
        <span className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0b6e4b] py-2.5 text-white">
          <MessageCircle className="size-3.5" /> Send on WhatsApp
        </span>
        <span className="bg-background flex items-center justify-center gap-1.5 rounded-xl py-2.5">Preview</span>
      </div>
      <div className="text-muted-foreground mt-3 text-xs font-semibold">Opened 3 times · last 2 minutes ago</div>
      <ul className="mt-4 space-y-2 border-t-[1.5px] pt-4">
        {feed.map((f) => (
          <li key={f.what} className="flex items-start gap-3">
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", f.tone)}>{f.icon}</span>
            <div className="min-w-0 flex-1 text-[0.8125rem] leading-snug">
              <span className="font-bold">{f.who}</span> {f.what}
              <div className="text-muted-foreground text-xs font-semibold">{f.sub}</div>
            </div>
            <span className="text-muted-foreground text-xs font-bold">{f.when}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Feature rows

const BOARD: { title: string; tone: string; cards: { b: string; t: string; tint: string; amt: number; pill: React.ReactNode; hot?: boolean }[] }[] = [
  {
    title: "Talking",
    tone: "bg-canvas",
    cards: [{ b: "Sunday Brew", t: "Cold brew launch", tint: "tint-2", amt: 4_000_000, pill: <StatusPill tone="due">Negotiating</StatusPill> }],
  },
  {
    title: "Creating",
    tone: "bg-canvas",
    cards: [{ b: "Zeno Fitness", t: "30-day challenge", tint: "tint-4", amt: 15_000_000, pill: <StatusPill tone="sent">Draft due 21 Dec</StatusPill> }],
  },
  {
    title: "Live, not paid",
    tone: "bg-[#ffe1ec] dark:bg-[#3a1626]",
    cards: [
      { b: "Glowkind", t: "Diwali glow edit", tint: "tint-1", amt: 10_000_000, pill: <StatusPill tone="late">13 days late</StatusPill>, hot: true },
      { b: "Northpeak", t: "Earbuds reel", tint: "tint-2", amt: 6_000_000, pill: <StatusPill tone="due">Due 23 Dec</StatusPill> },
    ],
  },
  {
    title: "Paid",
    tone: "bg-canvas",
    cards: [{ b: "Paperfold", t: "Back to school", tint: "tint-5", amt: 3_500_000, pill: <StatusPill tone="paid">Paid</StatusPill> }],
  },
];

export function DealsBoardMock({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative grid min-w-0 grid-cols-2 items-start gap-3 select-none", className)}>
      {BOARD.map((col) => (
        <div key={col.title} className={cn("rounded-[20px] p-2.5", col.tone)}>
          <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2 text-[0.8125rem] font-bold">
            {col.title}
            <span className="bg-card grid size-5 place-items-center rounded-full text-xs">{col.cards.length}</span>
          </div>
          <div className="space-y-2">
            {col.cards.map((c) => (
              <div key={c.b} className={cn("bg-card rounded-2xl p-3", c.hot ? "border-foreground border-2" : "border-[1.5px]")}>
                <div className="flex items-center gap-2">
                  <Tile label={c.b.slice(0, 2).toUpperCase()} tint={c.tint} className="size-7 rounded-[9px]" />
                  <div className="min-w-0">
                    <div className="truncate text-[0.8125rem] leading-tight font-bold">{c.b}</div>
                    <div className="text-muted-foreground truncate text-xs">{c.t}</div>
                  </div>
                </div>
                <div className="figure-display mt-2 text-base">{formatINR(c.amt)}</div>
                <div className="mt-1.5">{c.pill}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ReminderLadderMock({ className }: { className?: string }) {
  const interest = msmeInterest(B.invoiceTotal, "2026-12-06", "2027-01-05", 625);
  const steps: { when: string; what: string; how: React.ReactNode; tone: "ink" | "due" | "late" }[] = [
    { when: "5 days before", what: "Friendly heads-up that it's due on 6 Dec", how: <><Mail className="size-3.5" /> Email</>, tone: "ink" },
    { when: "Due day", what: "Reminder lands in your morning email: nudge now?", how: <><Bell className="size-3.5" /> For you</>, tone: "due" },
    { when: "1 day late", what: "Polite nudge with the pay link", how: <><MessageCircle className="size-3.5" /> WhatsApp</>, tone: "late" },
    { when: "30 days late", what: `Firm note citing the MSME Act. Interest so far ${formatINR(Math.round(interest / 100) * 100)}`, how: <><Mail className="size-3.5" /> Email</>, tone: "late" },
  ];
  return (
    <div aria-hidden className={cn("bg-card text-card-foreground pop rounded-[26px] p-5 select-none sm:p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-bold">Invoice AK/26-27/003 · Glowkind</div>
        <span className="figure text-sm font-bold">{formatINR(B.invoiceTotal)}</span>
      </div>
      <ol className="relative mt-4 space-y-3 before:absolute before:top-3 before:bottom-3 before:left-[0.6875rem] before:border-l-2 before:border-dashed before:border-[var(--color-border)]">
        {steps.map((s) => (
          <li key={s.when} className="relative flex gap-3">
            <span
              className={cn(
                "relative z-10 mt-0.5 size-[1.375rem] shrink-0 rounded-full border-[3px] border-[var(--color-card)]",
                s.tone === "late" ? "bg-late" : s.tone === "due" ? "bg-mari" : "bg-foreground",
              )}
            />
            <div className="bg-background min-w-0 flex-1 rounded-2xl px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className={cn("text-[0.8125rem] font-extrabold", s.tone === "late" ? "text-late-ink" : s.tone === "due" ? "text-due-ink" : "")}>
                  {s.when}
                </span>
                <span className="text-muted-foreground flex items-center gap-1 text-xs font-bold">{s.how}</span>
              </div>
              <div className="mt-0.5 text-[0.8125rem] leading-snug">{s.what}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function TaxCalendarMock({ className }: { className?: string }) {
  // December 2026 starts on a Tuesday.
  const marks: Record<number, { label: string; tone: string }> = {
    11: { label: "GSTR-1", tone: "bg-[#e5e0ff] text-[#3a2c8f] dark:bg-[#2c2557] dark:text-[#d6ceff]" },
    15: { label: "Advance tax", tone: "bg-[#ffe7b8] text-[#7a4200] dark:bg-[#4a3212] dark:text-[#ffd98f]" },
    20: { label: "GSTR-3B", tone: "bg-[#e5e0ff] text-[#3a2c8f] dark:bg-[#2c2557] dark:text-[#d6ceff]" },
    31: { label: "TDS Q3", tone: "bg-[#cdeeea] text-[#0b5c56] dark:bg-[#133f3b] dark:text-[#a9e8e0]" },
  };
  const cells: (number | null)[] = [null, ...Array.from({ length: 31 }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return (
    <div aria-hidden className={cn("bg-card text-card-foreground pop rounded-[26px] p-5 select-none sm:p-6", className)}>
      <div className="flex items-baseline justify-between">
        <div className="font-display text-xl font-semibold">December</div>
        <div className="text-muted-foreground text-xs font-bold">FY 2026-27</div>
      </div>
      <div className="text-muted-foreground mt-3 grid grid-cols-7 text-center text-xs font-bold">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-1">
        {cells.map((d, i) => (
          <div key={i} className={cn("flex h-11 flex-col items-center justify-start rounded-xl pt-1 text-[0.8125rem] font-semibold sm:h-12", d && marks[d] ? marks[d].tone : "")}>
            {d}
            {d && marks[d] && <span className="mt-0.5 hidden max-w-full truncate px-0.5 text-[0.625rem] leading-none font-extrabold sm:block">{marks[d].label}</span>}
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="bg-background rounded-2xl px-3.5 py-2.5">
          <div className="text-muted-foreground text-xs font-bold">TDS to claim</div>
          <div className="figure-display text-xl">₹42,500</div>
        </div>
        <div className="bg-background rounded-2xl px-3.5 py-2.5">
          <div className="text-muted-foreground text-xs font-bold">Advance tax, 15 Dec</div>
          <div className="figure-display text-xl">₹31,200</div>
        </div>
      </div>
    </div>
  );
}

export function InquiryToDealMock({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("bg-card text-card-foreground pop-sm w-[17rem] rounded-[20px] p-3.5 select-none", className)}>
      <div className="flex items-center gap-2 text-xs font-extrabold">
        <span className="bg-brand text-brand-foreground rounded-full px-2 py-0.5">New lead</span>
        <span className="text-muted-foreground">from your media kit</span>
      </div>
      <div className="mt-2.5 flex items-center gap-2.5">
        <Tile label="LT" tint="tint-5" />
        <div className="min-w-0">
          <div className="text-sm leading-tight font-bold">Lumen Travel</div>
          <div className="text-muted-foreground text-xs">2 Reels + stories · budget ₹1–2L</div>
        </div>
      </div>
    </div>
  );
}

export function BrandFooterNote() {
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs font-semibold">
      <LogoMark size={14} /> Brands see your name, not ours.
    </span>
  );
}
