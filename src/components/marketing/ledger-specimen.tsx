import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SAMPLE_DEAL } from "@/components/marketing/stickers";

/**
 * "Your ₹1,00,000, sliced": a static specimen of the deal split (you keep,
 * agency, TDS) as a Studio card with a donut. Real numbers from the real
 * breakdown function, so it can never drift. Decoration: hide it from AT.
 */
export function DealSplitCard({ className }: { className?: string }) {
  const b = SAMPLE_DEAL;
  const parts = [
    { label: "You keep", value: b.netReceivable, color: "var(--brand)" },
    { label: "Agency (20%)", value: b.agencyFee, color: "var(--lilac)" },
    { label: "TDS, you get it back", value: b.tds, color: "var(--mari)" },
  ];
  const r = 15.915; // circumference 100, so dash lengths are percentages
  // Each arc starts where the previous one ended, from 12 o'clock.
  const slices = parts.map((p, i) => {
    const pct = (p.value / b.amount) * 100;
    const before = parts.slice(0, i).reduce((sum, q) => sum + (q.value / b.amount) * 100, 0);
    return { ...p, pct, offset: 25 - before };
  });
  const keepPct = Math.round((b.netReceivable / b.amount) * 100);

  return (
    <div className={cn("bg-card text-card-foreground rounded-[22px] border-[1.5px] p-5 text-left", className)}>
      <div className="font-display text-xl leading-tight font-semibold tracking-[-0.015em]">
        Your {formatINR(b.amount)}, sliced
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="relative size-28 shrink-0">
          <svg viewBox="0 0 42 42" className="size-full">
            {slices.map((s) => (
              <circle
                key={s.label}
                cx="21"
                cy="21"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="7"
                strokeDasharray={`${s.pct} ${100 - s.pct}`}
                strokeDashoffset={s.offset}
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-muted-foreground text-[0.625rem] font-bold">you keep</span>
            <span className="figure-display text-xl leading-none">{keepPct}%</span>
          </div>
        </div>
        <dl className="min-w-[11rem] flex-1 space-y-1.5 text-sm">
          {slices.map((s) => (
            <div key={s.label} className="flex items-center gap-2.5">
              <span className="size-3 shrink-0 rounded-[4px]" style={{ background: s.color }} />
              <dt className="flex-1 font-semibold">{s.label}</dt>
              <dd className="figure-display text-base">{formatINR(s.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-4 rounded-2xl bg-[#25170e] px-4 py-3 text-[#fbefe2] dark:bg-black/45">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-bold">Lands in your bank</span>
          <span className="figure-display text-2xl text-[#ffb21e]">{formatINR(b.bankCredit)}</span>
        </div>
        <div className="mt-0.5 text-xs text-[#fbefe2]/75">
          Includes {formatINR(b.gst)} GST that you pay to the government with GSTR-3B.
        </div>
      </div>
    </div>
  );
}
