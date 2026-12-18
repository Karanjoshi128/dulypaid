import { MessageCircle } from "lucide-react";
import { StatusPill } from "@/components/bits";
import { computeBreakdown } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Studio "stickers": small rotated cards used as decoration on the landing hero,
 * the auth panel and empty marketing moments. Every sticker is a plain block, so
 * callers position and rotate it with `className`.
 *
 * The money is the ₹1 lakh reel from the real breakdown function (20% agency
 * fee kept by the agency, 10% TDS), so the stickers can never drift from the app.
 */
export const SAMPLE_DEAL = computeBreakdown({
  amount: 10_000_000,
  agencyFeeBps: 2000,
  agencyFeeMode: "DEDUCTED",
  tdsBps: 1000,
  gstBps: 1800,
  supplyType: "INTRA",
});

/** A brand deal card that's late: the one card on a board that gets the pop. */
export function LateDealSticker({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("bg-card text-card-foreground pop-sm @container rounded-[20px] p-3.5", className)}>
      <div className="flex items-center gap-2.5">
        <span className="tint-bg tint-0 grid size-9 shrink-0 place-items-center rounded-[11px] text-xs font-extrabold">GL</span>
        <div className="min-w-0 text-left">
          <div className="leading-tight font-bold">Glowkind</div>
          <div className="text-muted-foreground truncate text-xs">Diwali glow edit</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <span className="figure-display text-lg">{formatINR(SAMPLE_DEAL.amount)}</span>
        <StatusPill tone="late">12 days late</StatusPill>
      </div>
    </div>
  );
}

/** The WhatsApp nudge, already sent. */
export function WhatsAppSticker({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pop bg-whatsapp rounded-[20px] p-4 text-left text-[#06290f]", className)}>
      <div className="flex items-center gap-2 font-extrabold">
        <MessageCircle className="size-[1.125rem]" strokeWidth={2.4} />
        Reminder sent
      </div>
      <p className="mt-1.5 text-[0.8125rem] leading-snug font-medium">
        &ldquo;Hi Riya, a gentle reminder that invoice AK/26-27/003 was due on 6 Dec…&rdquo;
      </p>
    </div>
  );
}

/** Marigold: the money you keep. Text on marigold is always ink. */
export function KeepSticker({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pop bg-mari @container rounded-[22px] p-5 text-left text-[#25170e]", className)}>
      <div className="font-extrabold">You keep</div>
      <div className="figure-display text-[2.5rem] leading-[1.05] @[16rem]:text-5xl">
        {formatINR(SAMPLE_DEAL.netReceivable)}
      </div>
      <div className="mt-1 text-[0.8125rem] leading-snug font-semibold">
        from {formatINR(SAMPLE_DEAL.amount)} · after 20% agency and 10% TDS
      </div>
    </div>
  );
}

/** Lilac speech sticker. */
export function LilacSticker({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pop bg-lilac w-fit rounded-2xl px-4 py-2.5 text-base leading-snug font-extrabold text-[#25170e]",
        className,
      )}
    >
      45 days? Hum yaad dilayenge.
    </div>
  );
}

/** An export payment that landed. */
export function ReceivedSticker({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("bg-card text-card-foreground rounded-[22px] border-[1.5px] p-4 text-left", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="font-bold">Lumen Travel</span>
        <StatusPill tone="paid">Received</StatusPill>
      </div>
      <div className="figure-display mt-1.5 text-[1.75rem] leading-tight">
        {formatINR(SAMPLE_DEAL.amount, { sign: true })}
      </div>
      <div className="text-muted-foreground text-xs">Export invoice · no GST · landed 3 Dec</div>
    </div>
  );
}

const PEOPLE: [string, string][] = [
  ["AK", "bg-brand text-[#25170e]"],
  ["RM", "bg-teal text-[#25170e]"],
  ["IR", "bg-mari text-[#25170e]"],
  ["KS", "bg-tax text-[#25170e]"],
  ["MG", "bg-foreground text-background"],
];

/** Overlapping initials, decoration only. */
export function AvatarStack({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex justify-center", className)}>
      {PEOPLE.map(([initials, tone]) => (
        <span
          key={initials}
          className={cn(
            "border-background -ml-2.5 grid size-11 place-items-center rounded-full border-[3px] text-[0.8125rem] font-extrabold first:ml-0",
            tone,
          )}
        >
          {initials}
        </span>
      ))}
    </div>
  );
}
