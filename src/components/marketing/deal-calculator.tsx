"use client";

import { useMemo, useState } from "react";
import { BreakdownCard } from "@/components/breakdown-card";
import { Field, MoneyInput, NativeSelect, PercentInput, SegmentedControl } from "@/components/form";
import { computeBreakdown, TDS_PRESETS, tdsBpsFor } from "@/lib/finance";
import type { SupplyType } from "@/lib/gst";
import { formatINR } from "@/lib/money";

/** The landing page's live demo: the reel's ₹1 lakh breakdown, editable. */
export function DealCalculator() {
  const [amount, setAmount] = useState<number | null>(10_000_000);
  const [agency, setAgency] = useState(2000);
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

  return (
    <div className="relative">
      {/* The "you keep" moment: marigold, ink text, updates as you type. */}
      <div
        aria-live="polite"
        className="pop bg-mari relative z-10 mx-3 -mb-6 flex -rotate-[1.5deg] flex-wrap items-end justify-between gap-x-6 gap-y-2 rounded-[22px] px-5 py-4 text-[#25170e] sm:mx-6"
      >
        <div>
          <div className="text-sm font-extrabold">You keep</div>
          <div className="figure-display text-4xl leading-[1.05] sm:text-[2.75rem]">{formatINR(b.netReceivable)}</div>
        </div>
        <div className="text-[0.8125rem] font-semibold sm:text-right">
          Lands in your bank
          <div className="figure text-lg">{formatINR(b.bankCredit)}</div>
        </div>
      </div>
      <div className="bg-card rounded-[22px] border-[1.5px] px-4 pt-11 pb-4 sm:px-5 sm:pb-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Deal value" htmlFor="cv">
            <MoneyInput id="cv" value={amount} onChange={setAmount} />
          </Field>
          <Field label="Agency fee" htmlFor="ca">
            <PercentInput id="ca" bps={agency} onChange={setAgency} max={50} />
          </Field>
          <Field label="TDS" htmlFor="ct">
            <NativeSelect id="ct" value={tds} onChange={(e) => setTds(e.target.value)}>
              {TDS_PRESETS.filter((p) => p.bps !== null).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="GST">
            <SegmentedControl
              size="sm"
              value={gst}
              onChange={setGst}
              options={[
                { value: "INTRA", label: "Same state" },
                { value: "INTER", label: "Other" },
                { value: "NONE", label: "None" },
              ]}
            />
          </Field>
        </div>
        <BreakdownCard
          className="mt-4"
          compact
          b={b}
          agencyFeeBps={agency}
          tdsBps={tdsBps}
          gstBps={1800}
          supplyType={gst as SupplyType}
          eyebrow="Try it · your deal"
        />
      </div>
    </div>
  );
}
