import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/brand";

/** The mark: a lowercase "b" (stem + bowl) on a vermilion ledger tile. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      <rect width="32" height="32" rx="8" fill="var(--brand, #d9472b)" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="rgb(0 0 0 / 0.12)" />
      <path
        d="M11 6.75v18.5"
        stroke="#fbf6ee"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
      <circle cx="17.25" cy="19" r="5.6" fill="none" stroke="#fbf6ee" strokeWidth="2.75" />
      {/* the ledger's margin rule */}
      <path d="M24.5 6.75v4.5" stroke="#fbf6ee" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} />
      <span
        className="font-serif text-[1.45rem] leading-none font-medium tracking-[-0.03em] italic"
        style={{ fontSize: size * 0.82 }}
      >
        {APP_NAME.toLowerCase()}
      </span>
    </span>
  );
}
