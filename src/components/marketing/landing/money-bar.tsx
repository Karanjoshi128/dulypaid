"use client";

import { useMemo, useState } from "react";
import { Field, MoneyInput, NativeSelect, PercentInput, SegmentedControl } from "@/components/form";
import { computeBreakdown, TDS_PRESETS, tdsBpsFor } from "@/lib/finance";
import type { SupplyType } from "@/lib/gst";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * "Where your ₹1 lakh goes": the deal maths as one stacked bar. Same function
 * every deal in the app runs, so the landing can't promise different numbers.
 */
export function MoneyBar() {
  const [amount, setAmount] = useState<number | null>(10_000_000);
  const [agency, setAgency] = useState(0);
  const [tds, setTds] = useState("PROFESSIONAL_10");
  const [gst, setGst] = useState<"INTRA" | "INTER" | "NONE">("INTRA");
  const tdsBps = tdsBpsFor(tds, 1000);
  const b = useMemo(
    () =>
      computeBreakdown({
        amount: amount ?? 0,
        agencyFeeBps: agency,
        agencyFeeMode: "DEDUCTED",
        tdsBps,
        gstBps: 1800,
        supplyType: gst as SupplyType,
      }),
    [amount, agency, tdsBps, gst],
  );

  // The bar shows everything the brand pays out: deal value plus GST.
  const whole = Math.max(1, b.amount + b.gst);
  const parts = [
    { key: "bank", label: "Yours, in your bank", note: "What you earned, after TDS and the cut", value: b.netReceivable, cls: "bg-mari", ink: true },
    { key: "tds", label: "TDS, yours to claim back", note: "Deducted by the brand, credited against your tax", value: b.tds, cls: "bg-[#0fa39a]", ink: true },
    { key: "agency", label: "Your manager's cut", note: `${agency / 100}% of the deal, kept by the agency`, value: b.agencyFee, cls: "bg-[#b9a6ff]", ink: true },
    { key: "gst", label: "GST, owed to the government", note: "Reaches your bank with the payment, then goes out in GSTR-3B", value: b.gst, cls: "bg-[repeating-linear-gradient(135deg,#25170e_0_2px,transparent_2px_7px)] bg-card dark:bg-[repeating-linear-gradient(135deg,#fbefe2_0_2px,transparent_2px_7px)]", ink: false },
  ].filter((p) => p.value > 0);

  return (
    <div className="bg-card text-card-foreground pop rounded-[28px] p-5 sm:p-7">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Deal value (before GST)" htmlFor="mb-v">
          <MoneyInput id="mb-v" value={amount} onChange={setAmount} />
        </Field>
        <Field label="Manager's cut (0 if none)" htmlFor="mb-a">
          <PercentInput id="mb-a" bps={agency} onChange={setAgency} max={50} />
        </Field>
        <Field label="TDS the brand deducts" htmlFor="mb-t">
          <NativeSelect id="mb-t" value={tds} onChange={(e) => setTds(e.target.value)}>
            {TDS_PRESETS.filter((p) => p.bps !== null).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="GST on the invoice">
          <SegmentedControl
            size="sm"
            value={gst}
            onChange={setGst}
            options={[
              { value: "INTRA", label: "Same state" },
              { value: "INTER", label: "Other state" },
              { value: "NONE", label: "Not registered" },
            ]}
          />
        </Field>
      </div>

      <div className="mt-7" aria-live="polite">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <div>
            <div className="text-muted-foreground text-sm font-bold">You keep</div>
            <div className="figure-display text-[2.75rem] leading-none tracking-[-0.03em] sm:text-5xl">{formatINR(b.netReceivable)}</div>
          </div>
          <div className="text-muted-foreground text-sm font-semibold sm:text-right">
            The brand pays out
            <div className="figure text-foreground text-lg font-bold">{formatINR(b.amount + b.gst)}</div>
          </div>
        </div>

        <div className="mt-4 flex h-12 gap-[3px] overflow-hidden rounded-2xl border-2 border-[var(--color-foreground)] p-[3px]" role="img" aria-label={parts.map((p) => `${p.label} ${formatINR(p.value)}`).join(", ")}>
          {parts.map((p) => (
            <div
              key={p.key}
              className={cn("h-full rounded-[10px] transition-[flex-grow] duration-300 motion-reduce:transition-none", p.cls)}
              style={{ flexGrow: p.value / whole, flexBasis: 0, minWidth: 6 }}
            />
          ))}
        </div>

        <ul className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {parts.map((p) => (
            <li key={p.key} className="flex items-start gap-3">
              <span aria-hidden className={cn("mt-1 size-3.5 shrink-0 rounded-[4px] border-[1.5px] border-[var(--color-foreground)]", p.cls)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-sm font-bold">
                  {p.label}
                  <span className="figure">{formatINR(p.value)}</span>
                </div>
                <p className="text-muted-foreground text-xs leading-snug">{p.note}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
