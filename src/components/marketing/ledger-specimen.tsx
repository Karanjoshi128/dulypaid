import { computeBreakdown } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * A static specimen of the deal breakdown, used as decoration on the auth
 * stage. Real numbers from the real function, so it can never drift.
 */
export function LedgerSpecimen({ className }: { className?: string }) {
  const b = computeBreakdown({
    amount: 10000000,
    agencyFeeBps: 2000,
    agencyFeeMode: "DEDUCTED",
    tdsBps: 1000,
    gstBps: 1800,
    supplyType: "INTRA",
  });
  const rows: [string, string, "neg" | "pos" | "plain"][] = [
    ["Locked deal value", formatINR(b.amount), "plain"],
    ["Agency fee · 20%", formatINR(-b.agencyFee), "neg"],
    ["TDS · 10%", formatINR(-b.tds), "neg"],
  ];
  return (
    <div
      className={cn(
        "margin-rule rounded-2xl border border-white/10 bg-white/[0.035] py-5 pr-5 pl-10 backdrop-blur-sm",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <span className="label-caps text-white/45">Brand deal · FY 2026-27</span>
        <span className="rounded-full bg-[#f0aa2a]/15 px-2 py-0.5 font-mono text-[0.625rem] font-semibold tracking-wider text-[#ffc766] uppercase">
          Due in 5 days
        </span>
      </div>
      <dl className="mt-4 space-y-2.5 text-sm">
        {rows.map(([k, v, tone]) => (
          <div key={k} className="flex items-baseline justify-between gap-4">
            <dt className="text-white/60">{k}</dt>
            <dd className={cn("figure", tone === "neg" ? "text-[#ff8f80]" : "text-white/85")}>{v}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 border-t border-white/10 pt-2.5">
          <dt className="font-medium">Net receivable</dt>
          <dd className="figure double-rule text-lg text-white">{formatINR(b.netReceivable)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 text-white/45">
          <dt>GST 18%, shown separately</dt>
          <dd className="figure">{formatINR(b.gst, { sign: true })}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-white/60">Expected in bank</dt>
          <dd className="figure text-[#63dd9c]">{formatINR(b.bankCredit)}</dd>
        </div>
      </dl>
    </div>
  );
}
