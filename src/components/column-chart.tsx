"use client";

import { useState } from "react";
import { formatINR, formatINRCompact } from "@/lib/money";
import { cn } from "@/lib/utils";

export interface Column {
  key: string;
  label: string;
  /** The solid bar. */
  value: number;
  /** An optional lighter bar behind it in the same hue (e.g. invoiced behind received). */
  ghost?: number;
  /** Status override for the solid bar (e.g. overdue). */
  tone?: "late";
  /** Longer label for the tooltip. */
  title?: string;
  note?: string;
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

/**
 * Columns in plain HTML: 4px rounded data-ends, ≤24px thick, hairline grid,
 * a hover/focus tooltip per column. Money values in paise.
 */
export function ColumnChart({
  columns,
  height = 168,
  valueLabel,
  ghostLabel,
  ariaLabel,
  thinLabels = false,
}: {
  columns: Column[];
  height?: number;
  valueLabel: string;
  ghostLabel?: string;
  ariaLabel: string;
  /** Show every other x label on small screens. */
  thinLabels?: boolean;
}) {
  const [active, setActive] = useState<string | null>(null);
  const max = niceMax(Math.max(1, ...columns.map((c) => Math.max(c.value, c.ghost ?? 0))));
  const ticks = [max, max / 2, 0];

  return (
    <figure aria-label={ariaLabel} className="min-w-0">
      {ghostLabel && (
        <figcaption className="text-muted-foreground mb-3 flex flex-wrap gap-4 text-xs">
          <span className="flex items-center gap-1.5">
            <span className="bg-chart-ink size-2.5 rounded-[3px]" /> {valueLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="bg-chart-ink/25 size-2.5 rounded-[3px]" /> {ghostLabel}
          </span>
        </figcaption>
      )}
      <div className="flex gap-2">
        {/* y ticks */}
        <div className="text-muted-foreground relative w-10 shrink-0 font-semibold tabular-nums text-[0.625rem]" style={{ height }}>
          {ticks.map((t, i) => (
            <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}>
              {t === 0 ? "0" : formatINRCompact(t).replace("₹", "")}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          {/* grid */}
          <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height }}>
            {ticks.map((_, i) => (
              <div key={i} className="bg-border absolute inset-x-0 h-px" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
            ))}
          </div>
          <div className="relative flex items-end gap-0.5" style={{ height }}>
            {columns.map((c) => {
              const h = (c.value / max) * height;
              const gh = c.ghost ? (c.ghost / max) * height : 0;
              const on = active === c.key;
              return (
                <div
                  key={c.key}
                  tabIndex={0}
                  role="img"
                  aria-label={`${c.title ?? c.label}: ${valueLabel} ${formatINR(c.value)}${c.ghost !== undefined && ghostLabel ? `, ${ghostLabel} ${formatINR(c.ghost)}` : ""}`}
                  onMouseEnter={() => setActive(c.key)}
                  onMouseLeave={() => setActive((a) => (a === c.key ? null : a))}
                  onFocus={() => setActive(c.key)}
                  onBlur={() => setActive(null)}
                  className="group relative flex h-full flex-1 cursor-default items-end justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  <div className={cn("absolute inset-x-0 bottom-0 top-0 rounded-md transition-colors", on && "bg-accent/60")} />
                  <div className="relative flex h-full w-full max-w-6 items-end justify-center">
                    {c.ghost !== undefined && gh > 0 && (
                      <div className="bg-chart-ink/22 absolute bottom-0 w-full rounded-t-[4px]" style={{ height: Math.max(2, gh) }} />
                    )}
                    {h > 0 && (
                      <div
                        className={cn(
                          "relative w-full rounded-t-[4px]",
                          c.tone === "late" ? "bg-late" : "bg-chart-ink",
                          c.ghost !== undefined && "w-[62%]",
                        )}
                        style={{ height: Math.max(2, h) }}
                      />
                    )}
                  </div>
                  {on && (
                    <div className="bg-popover text-popover-foreground pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-48 -translate-x-1/2 rounded-lg px-3 py-2 text-xs shadow-[0_0_0_1px_var(--border),0_8px_24px_-8px_rgb(40_30_10/0.25)]">
                      <div className="font-medium">{c.title ?? c.label}</div>
                      <div className="text-muted-foreground mt-1 flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5">
                          <span className={cn("size-2 rounded-[2px]", c.tone === "late" ? "bg-late" : "bg-chart-ink")} />
                          {valueLabel}
                        </span>
                        <span className="figure text-foreground">{formatINR(c.value)}</span>
                      </div>
                      {c.ghost !== undefined && ghostLabel && (
                        <div className="text-muted-foreground mt-0.5 flex items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5">
                            <span className="bg-chart-ink/25 size-2 rounded-[2px]" />
                            {ghostLabel}
                          </span>
                          <span className="figure text-foreground">{formatINR(c.ghost)}</span>
                        </div>
                      )}
                      {c.note && <div className="text-muted-foreground mt-1">{c.note}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {/* x labels */}
          {/* Each label centres on its column and may spill into the gap left by a
              hidden neighbour; boxing it to the column width cut "15 Nov" to "15 …". */}
          <div className="mt-2 flex gap-0.5">
            {columns.map((c, i) => (
              <span key={c.key} className="relative h-3.5 flex-1">
                <span
                  className={cn(
                    "text-muted-foreground absolute top-0 font-semibold tabular-nums text-[0.625rem] whitespace-nowrap",
                    i === 0 ? "left-0" : i === columns.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2",
                    thinLabels && i % 2 === 1 && "max-sm:invisible",
                    c.tone === "late" && "text-late-ink",
                  )}
                >
                  {c.label}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
