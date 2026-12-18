// Pieces of the public media kit that the editor's live preview reuses, so the
// creator sees exactly what brands see. Plain components: safe on server and client.
import { initialsFor } from "@/components/bits";
import { PLATFORM_LABEL, type PlatformId } from "@/lib/labels";
import { cn } from "@/lib/utils";

/** Follower counts the way platforms show them: 412K, 1.2M (not the en-IN "4.1L"). */
export const compactIN = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** "Skincare, Travel · Mumbai · English + Hindi" */
export function kitLine(niches: string[], location: string | null | undefined, languages: string[]): string {
  return [niches.join(", "), location?.trim(), languages.join(" + ")].filter(Boolean).join(" · ");
}

/** The handle chip text: host and path, no scheme. */
export function kitChip(base: string, handle: string): string {
  return `${base.replace(/^https?:\/\//, "")}/c/${handle}`;
}

export function KitAvatar({ name, avatarUrl, compact, className }: { name: string; avatarUrl?: string | null; compact?: boolean; className?: string }) {
  const frame = cn(
    "border-card shrink-0 -rotate-[4deg] border-4",
    compact ? "size-16 rounded-[20px]" : "size-24 rounded-[26px] sm:size-28 sm:rounded-[30px] lg:size-32 lg:rounded-[34px]",
    className,
  );
  if (avatarUrl) {
    return (
      // A user-supplied URL on any host, so a plain <img>.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={avatarUrl} alt={name} referrerPolicy="no-referrer" className={cn(frame, "bg-muted object-cover")} />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        frame,
        "bg-foreground text-background font-display grid place-items-center font-bold tracking-[-0.02em]",
        compact ? "text-[1.375rem]" : "text-[2.125rem] sm:text-[2.5rem] lg:text-[2.875rem]",
      )}
    >
      {initialsFor(name || "?")}
    </span>
  );
}

/**
 * The pink-to-marigold band with the handle chip and the tilted avatar hanging
 * off its bottom edge. Text on the band is always ink, in both themes.
 */
export function KitBand({
  name,
  avatarUrl,
  chip,
  compact,
  children,
  className,
}: {
  name: string;
  avatarUrl?: string | null;
  chip?: string;
  compact?: boolean;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("from-brand to-mari relative bg-linear-160", compact ? "h-24" : "h-[200px] lg:h-[232px]", className)}>
      {children}
      {chip && (
        <span
          className={cn(
            "absolute truncate rounded-full bg-white/90 font-bold text-[#25170e]",
            compact
              ? "right-3 bottom-2.5 h-6 max-w-[calc(100%-6.5rem)] px-2.5 text-[0.6875rem] leading-6"
              : "right-4 bottom-3.5 h-7 max-w-[calc(100%-9.5rem)] px-3 text-xs leading-7 sm:max-w-[calc(100%-11rem)] lg:right-6 lg:bottom-5 lg:max-w-[calc(100%-13rem)]",
          )}
        >
          {chip}
        </span>
      )}
      <KitAvatar
        name={name}
        avatarUrl={avatarUrl}
        compact={compact}
        className={cn("absolute", compact ? "-bottom-7 left-4" : "-bottom-11 left-5 sm:-bottom-12 sm:left-6 lg:-bottom-14 lg:left-8")}
      />
    </div>
  );
}

export interface KitSocial {
  id: string;
  platform: string;
  followers: number | null;
  avgViews: number | null;
  engagementBps: number | null;
}

/** Follower tiles per platform, then engagement. Fraunces numbers on cream tiles. */
export function KitStats({ socials, compact, className }: { socials: KitSocial[]; compact?: boolean; className?: string }) {
  const counted = socials.filter((s) => s.followers != null);
  const er = socials.filter((s) => s.engagementBps != null);
  if (counted.length === 0 && er.length === 0) return null;
  const avgEr = er.length ? er.reduce((a, s) => a + s.engagementBps!, 0) / er.length / 100 : 0;
  const tile = cn("bg-background min-w-0 rounded-[16px]", compact ? "px-2.5 py-2" : "p-3 sm:p-4");
  const num = cn("figure-display block leading-none", compact ? "text-lg" : "text-[1.375rem] sm:text-[1.75rem]");
  const label = cn("text-muted-foreground mt-1.5 block truncate font-bold", compact ? "text-[0.625rem]" : "text-[0.6875rem] sm:text-xs");
  const detail = "text-muted-foreground mt-0.5 block truncate text-[0.6875rem]";
  return (
    <ul
      className={cn(
        "grid gap-2.5",
        compact ? "grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))] gap-2" : "grid-cols-[repeat(auto-fit,minmax(6.25rem,1fr))]",
        className,
      )}
    >
      {counted.map((s) => (
        <li key={s.id} className={tile}>
          <span className={num}>{compactIN.format(s.followers!)}</span>
          <span className="sr-only"> followers on </span>
          <span className={label}>{PLATFORM_LABEL[s.platform as PlatformId] ?? s.platform}</span>
          {!compact && s.avgViews != null && <span className={detail}>{compactIN.format(s.avgViews)} avg. views</span>}
        </li>
      ))}
      {er.length > 0 && (
        <li className={tile}>
          <span className={num}>{avgEr.toFixed(1)}%</span>
          <span className="sr-only"> </span>
          <span className={label}>{compact ? "Eng. rate" : "Engagement"}</span>
          {!compact && (
            <span className={detail}>{er.length === 1 ? `on ${PLATFORM_LABEL[er[0].platform as PlatformId] ?? er[0].platform}` : "average"}</span>
          )}
        </li>
      )}
    </ul>
  );
}
