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

const TONE: Record<Tone, { dot: string; text: string; live?: boolean }> = {
  late: { dot: "text-late", text: "text-late-ink" },
  due: { dot: "text-due", text: "text-due-ink" },
  paid: { dot: "text-paid", text: "text-paid-ink" },
  sent: { dot: "text-sent", text: "text-sent-ink" },
  muted: { dot: "text-muted-foreground/45", text: "text-muted-foreground" },
  brand: { dot: "text-brand", text: "text-brand-ink" },
  ink: { dot: "text-foreground", text: "text-foreground" },
};

/** A pill with a tally dot: the one status shape used everywhere. */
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
        "bg-card inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[0.6875rem] font-medium whitespace-nowrap shadow-[0_0_0_1px_var(--border)]",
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

// A warm, ledger-friendly palette for brand monograms, picked by name hash.
const MONO = ["#d9472b", "#1b7a5a", "#3768d8", "#a2662b", "#7b4fd1", "#c03a6b", "#2f7f95", "#5b6b2a"];

export function monogramColor(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return MONO[h % MONO.length];
}

export function BrandMonogram({ name, className }: { name: string; className?: string }) {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w));
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? name).slice(0, 2)).toUpperCase();
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-[10px] font-mono text-xs font-semibold tracking-wide text-white shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1),inset_0_1px_0_0_rgb(255_255_255/0.2)]",
        className,
      )}
      style={{ backgroundColor: monogramColor(name) }}
    >
      {initials}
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
