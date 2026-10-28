import { MARK } from "@/lib/brand";

/**
 * The mark for next/og images (app icons, share cards). Plain SVG with fixed
 * colours, since those renderers have no CSS variables.
 */
export function MarkImage({ size, rounded = true }: { size: number; rounded?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx={rounded ? 8 : 0} fill={MARK.tile} />
      <circle cx={MARK.bowl.cx} cy={MARK.bowl.cy} r={MARK.bowl.r} fill="none" stroke={MARK.ink} strokeWidth={MARK.stroke} />
      <path d={MARK.stem} stroke={MARK.ink} strokeWidth={MARK.stroke} strokeLinecap="round" />
      <path d={MARK.rule} stroke={MARK.ink} strokeWidth={MARK.ruleStroke} strokeLinecap="round" />
    </svg>
  );
}
