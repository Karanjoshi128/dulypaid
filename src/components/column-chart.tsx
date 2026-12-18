"use client";

import { useState } from "react";
import { formatINR } from "@/lib/money";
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

/** Whole rupees in tooltips and labels: a chart is a summary, paise are noise there. */
const rupees = (paise: number) => formatINR(Math.round(paise / 100) * 100);

/**
 * One axis format, Indian style: ₹500, ₹50K, ₹1L, ₹2.5L, ₹1Cr. Never "50,000" next to "1L".
 */
function formatAxisINR(paise: number): string {
  const r = Math.abs(paise) / 100;
  if (r === 0) return "₹0";
  const num = (n: number) => String(Number(n.toFixed(n >= 10 ? 1 : 2)));
  const out = r >= 1_00_00_000 ? `${num(r / 1_00_00_000)}Cr` : r >= 1_00_000 ? `${num(r / 1_00_000)}L` : r >= 1_000 ? `${num(r / 1_000)}K` : num(r);
  return `${paise < 0 ? "−" : ""}₹${out}`;
}

/** en-IN writes September as "Sept"; the app uses three letters everywhere. */
const sep = (s: string) => s.replace("Sept", "Sep");

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

/**
 * Columns in plain HTML: 4px rounded data-ends, ≤24px thick, hairline grid,
 * a tooltip per column on hover, focus or tap. Money values in paise.
 * With nothing to plot it shows `emptyNote` instead of a flat 0/0/0 axis.
 */
export function ColumnChart({
  columns,
  height = 168,
  valueLabel,
  ghostLabel,
  ariaLabel,
  thinLabels = false,
  emptyNote = "Nothing to show yet.",
}: {
  columns: Column[];
  height?: number;
  valueLabel: string;
  ghostLabel?: string;
  ariaLabel: string;
  /** Show every other x label on small screens. */
  thinLabels?: boolean;
  /** Shown in place of the chart when every value is zero. */
  emptyNote?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const top = Math.max(0, ...columns.map((c) => Math.max(c.value, c.ghost ?? 0)));
  const max = niceMax(Math.max(1, top));
  const ticks = [max, max / 2, 0];

  if (top <= 0) {
    return (
      <figure aria-label={ariaLabel} className="min-w-0">
        <p className="text-muted-foreground border-foreground/15 rounded-[16px] border-[1.5px] border-dashed px-4 py-8 text-center text-sm">
          {emptyNote}
        </p>
      </figure>
    );
  }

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
              {formatAxisINR(t)}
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
                  aria-label={`${sep(c.title ?? c.label)}: ${valueLabel} ${rupees(c.value)}${c.ghost !== undefined && ghostLabel ? `, ${ghostLabel} ${rupees(c.ghost)}` : ""}`}
                  onMouseEnter={() => setActive(c.key)}
                  onMouseLeave={() => setActive((a) => (a === c.key ? null : a))}
                  onFocus={() => setActive(c.key)}
                  onBlur={() => setActive(null)}
                  // Touch: a tap opens the figures (and focuses the column); tapping elsewhere blurs it.
                  onClick={() => setActive(c.key)}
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
                      <div className="font-medium">{sep(c.title ?? c.label)}</div>
                      <div className="text-muted-foreground mt-1 flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5">
                          <span className={cn("size-2 rounded-[2px]", c.tone === "late" ? "bg-late" : "bg-chart-ink")} />
                          {valueLabel}
                        </span>
                        <span className="figure text-foreground">{rupees(c.value)}</span>
                      </div>
                      {c.ghost !== undefined && ghostLabel && (
                        <div className="text-muted-foreground mt-0.5 flex items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5">
                            <span className="bg-chart-ink/25 size-2 rounded-[2px]" />
                            {ghostLabel}
                          </span>
                          <span className="figure text-foreground">{rupees(c.ghost)}</span>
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
                  {sep(c.label)}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
