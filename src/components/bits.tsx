import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { PAY_STATUS_LABEL, type PayStatus } from "@/lib/status";
import {
  DELIVERABLE_STATUS_LABEL,
  STAGE_LABEL,
  type DeliverableStatusId,
  type Stage,
} from "@/lib/labels";

type Tone = "late" | "due" | "paid" | "sent" | "muted" | "brand" | "ink";

const TONE: Record<Tone, { dot: string; text: string; fill: string }> = {
  late: { dot: "text-late", text: "text-late-ink", fill: "bg-late/12 dark:bg-late/18" },
  due: { dot: "text-due", text: "text-due-ink", fill: "bg-due/18 dark:bg-due/16" },
  paid: { dot: "text-paid", text: "text-paid-ink", fill: "bg-paid/12 dark:bg-paid/16" },
  sent: { dot: "text-sent", text: "text-sent-ink", fill: "bg-sent/10 dark:bg-sent/18" },
  muted: { dot: "text-muted-foreground/50", text: "text-muted-foreground", fill: "bg-muted dark:bg-muted" },
  brand: { dot: "text-brand", text: "text-brand-ink", fill: "bg-brand/12 dark:bg-brand/16" },
  ink: { dot: "text-foreground", text: "text-foreground", fill: "bg-foreground/[0.07] dark:bg-foreground/10" },
};

/** A tinted pill with a status dot: the one status shape used everywhere. */
export function StatusPill({
  tone,
  children,
  live,
  className,
}: {
  tone: Tone;
  children: React.ReactNode;
  live?: boolean;
  className?: string;
}) {
  const t = TONE[tone];
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold whitespace-nowrap",
        t.fill,
        t.text,
        className,
      )}
    >
      <span className={cn("tally size-1.5", t.dot)} data-live={live ? "true" : undefined} />
      {children}
    </span>
  );
}

export const PAY_TONE: Record<PayStatus, Tone> = {
  NOT_INVOICED: "muted",
  AWAITING: "sent",
  DUE_SOON: "due",
  OVERDUE: "late",
  PARTIAL: "due",
  PAID: "paid",
};

export function PayStatusPill({ status, daysLate, className }: { status: PayStatus; daysLate?: number; className?: string }) {
  return (
    <StatusPill tone={PAY_TONE[status]} live={status === "OVERDUE"} className={className}>
      {status === "OVERDUE" && daysLate ? `Overdue ${daysLate}d` : PAY_STATUS_LABEL[status]}
    </StatusPill>
  );
}

const STAGE_TONE: Record<Stage, Tone> = {
  INBOUND: "brand",
  NEGOTIATING: "due",
  CONFIRMED: "sent",
  IN_PRODUCTION: "sent",
  DELIVERED: "paid",
  CLOSED: "ink",
  LOST: "muted",
};

export function StagePill({ stage, className }: { stage: string; className?: string }) {
  return (
    <StatusPill tone={STAGE_TONE[stage as Stage] ?? "muted"} className={className}>
      {STAGE_LABEL[stage as Stage] ?? stage}
    </StatusPill>
  );
}

const DELIVERABLE_TONE: Record<DeliverableStatusId, Tone> = {
  NOT_STARTED: "muted",
  DRAFTING: "sent",
  SUBMITTED: "due",
  CHANGES: "late",
  APPROVED: "paid",
  LIVE: "ink",
};

export function DeliverablePill({ status, className }: { status: string; className?: string }) {
  return (
    <StatusPill tone={DELIVERABLE_TONE[status as DeliverableStatusId] ?? "muted"} className={className}>
      {DELIVERABLE_STATUS_LABEL[status as DeliverableStatusId] ?? status}
    </StatusPill>
  );
}

// Brand tiles: eight pastel/ink pairs (`.tint-0`…`.tint-7` in globals.css), picked by name hash.
export function tintIndex(name: string): number {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 8;
}

/** Tint class for anything brand-coloured (monograms, deal headers). */
export function brandTint(name: string): string {
  return `tint-${tintIndex(name)}`;
}

export function initialsFor(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w));
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? name).slice(0, 2)).toUpperCase();
}

export function BrandMonogram({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "tint-bg grid size-9 shrink-0 place-items-center rounded-[11px] text-xs font-extrabold tracking-wide",
        brandTint(name),
        className,
      )}
    >
      {initialsFor(name)}
    </span>
  );
}

/** A money figure. `tone` colours deductions red and credits green. */
export function Money({
  paise,
  className,
  tone,
  sign,
  compact,
}: {
  paise: number;
  className?: string;
  tone?: "neg" | "pos" | "muted";
  sign?: boolean;
  compact?: boolean;
}) {
  return (
    <span
      className={cn(
        "figure",
        tone === "neg" && "text-late-ink",
        tone === "pos" && "text-paid-ink",
        tone === "muted" && "text-muted-foreground",
        className,
      )}
    >
      {compact ? formatINR(paise) : formatINR(paise, { sign })}
    </span>
  );
}

/** Small mono key/value row used in side panels. */
export function KV({ k, v, className }: { k: React.ReactNode; v: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-1.5 text-sm", className)}>
      <dt className="text-muted-foreground shrink-0">{k}</dt>
      <dd className="min-w-0 text-right break-words">{v}</dd>
    </div>
  );
}
