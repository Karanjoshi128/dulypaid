import { cn } from "@/lib/utils";
import { APP_NAME, MARK, WORDMARK } from "@/lib/brand";

/** The mark: a lowercase "d" on an accounting double rule, on a vermilion ledger tile. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      <rect width="32" height="32" rx="8" fill={`var(--brand, ${MARK.tile})`} />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="rgb(0 0 0 / 0.12)" />
      <circle {...MARK.bowl} fill="none" stroke={MARK.ink} strokeWidth={MARK.stroke} />
      <path d={MARK.stem} stroke={MARK.ink} strokeWidth={MARK.stroke} strokeLinecap="round" />
      <path d={MARK.rule} stroke={MARK.ink} strokeWidth={MARK.ruleStroke} strokeLinecap="round" />
    </svg>
  );
}

/** "duly" upright, "paid" in italic. Screen readers hear the name once. */
export function Wordmark({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <span className={cn("font-serif leading-none font-medium tracking-[-0.03em]", className)} style={style}>
      <span className="sr-only">{APP_NAME}</span>
      <span aria-hidden>
        {WORDMARK[0]}
        <span className="italic">{WORDMARK[1]}</span>
      </span>
    </span>
  );
}

export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} />
      <Wordmark style={{ fontSize: size * 0.8 }} />
    </span>
  );
}
