import { AlertTriangle, Check } from "lucide-react";
import { formatINR, formatPercent } from "@/lib/money";
import type { Breakdown } from "@/lib/finance";
import type { SupplyType } from "@/lib/gst";
import { cn } from "@/lib/utils";

/** A Studio card with a Fraunces title: the building block of the deal page. */
export function Panel({
  title,
  description,
  action,
  children,
  className,
  id,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("bg-card min-w-0 rounded-[22px] border-[1.5px] p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 id={id} className="font-display text-[1.3125rem] leading-tight font-semibold tracking-[-0.02em] sm:text-[1.4375rem]">
            {title}
          </h2>
          {description && <p className="text-muted-foreground mt-1 text-[0.8125rem] leading-relaxed font-medium">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A fine-print row: muted key, bold value, dashed rule above. */
export function FineRow({ k, v, className }: { k: React.ReactNode; v: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 border-t-[1.5px] border-dashed py-2.5 text-sm", className)}>
      <dt className="text-muted-foreground shrink-0 font-semibold">{k}</dt>
      <dd className="min-w-0 text-right font-bold break-words">{v}</dd>
    </div>
  );
}

/** WhatsApp-style glyph (a chat bubble with a handset), not the trademark logo. */
export function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-4", className)}>
      <path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
      <path
        fill="var(--whatsapp)"
        d="M9.2 7.4c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.2s1 2.6 1.1 2.8c.1.2 1.9 3 4.7 4.1 2.3.9 2.8.7 3.3.7.5-.1 1.6-.7 1.9-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.9-.9c-.3-.1-.5-.1-.7.1l-.8 1c-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.8-.7-1.4-1.6-1.6-1.9-.2-.3 0-.4.1-.6l.4-.5.3-.5c.1-.2 0-.4 0-.5l-.9-2.2z"
      />
    </svg>
  );
}

// ---- "Your ₹X, sliced": where the deal amount goes.

function arc(c: number, r: number, a0: number, a1: number) {
  const x0 = c + r * Math.cos(a0);
  const y0 = c + r * Math.sin(a0);
  const x1 = c + r * Math.cos(a1);
  const y1 = c + r * Math.sin(a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Ring chart with small gaps between segments. Decorative: the legend carries the numbers. */
function Donut({ parts }: { parts: { value: number; className: string }[] }) {
  const size = 200;
  const w = 32;
  const c = size / 2;
  const r = c - w / 2;
  const total = parts.reduce((s, p) => s + p.value, 0);
  const shown = parts.filter((p) => p.value > 0);
  let a = -Math.PI / 2;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden className="size-full">
      {total <= 0 ? (
        <circle cx={c} cy={c} r={r} fill="none" strokeWidth={w} className="stroke-muted" />
      ) : shown.length === 1 ? (
        <circle cx={c} cy={c} r={r} fill="none" strokeWidth={w} className={shown[0].className} />
      ) : (
        shown.map((p, i) => {
          const span = (2 * Math.PI * p.value) / total;
          const gap = Math.min(0.03, span / 4);
          const d = arc(c, r, a + gap, a + span - gap);
          a += span;
          return <path key={i} d={d} fill="none" strokeWidth={w} className={p.className} />;
        })
      )}
    </svg>
  );
}

export function SliceCard({
  b,
  agencyFeeBps,
  agencyName,
  gstBps,
  supplyType,
}: {
  b: Breakdown;
  agencyFeeBps: number;
  agencyName: string | null;
  gstBps: number;
  supplyType: SupplyType;
}) {
  const keepPct = b.amount > 0 ? Math.round((b.netReceivable / b.amount) * 100) : 0;
  const hasGst = supplyType === "INTRA" || supplyType === "INTER";
  const rows = [
    { label: "You keep", value: b.netReceivable, swatch: "bg-brand", stroke: "stroke-brand" },
    ...(b.agencyFee > 0
      ? [
          {
            label: `${agencyName || "Agency"} (${formatPercent(agencyFeeBps)})${b.agencyPaidSeparately ? ", you pay it" : ""}`,
            value: b.agencyFee,
            swatch: "bg-lilac",
            stroke: "stroke-lilac",
          },
        ]
      : []),
    ...(b.tds > 0
      ? [{ label: "TDS, counted towards your income tax", value: b.tds, swatch: "bg-mari", stroke: "stroke-mari" }]
      : []),
  ];

  return (
    <Panel id="sliced" title={<>Your {formatINR(b.amount)}, sliced</>}>
      <div className="@container mt-5">
        <div className="flex flex-col items-center gap-6 @min-[30rem]:flex-row @min-[30rem]:items-center @min-[30rem]:gap-7">
          <div className="relative size-44 shrink-0 @min-[30rem]:size-[12.5rem]">
            <Donut parts={rows.map((r) => ({ value: r.value, className: r.stroke }))} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-muted-foreground text-xs font-bold">you keep</span>
              <span className="figure-display text-[2rem] leading-none @min-[30rem]:text-[2.25rem]">{keepPct}%</span>
            </div>
          </div>

          <div className="w-full min-w-0 flex-1">
            <dl>
              {rows.map((r) => (
                <div key={r.label} className="flex items-center gap-2.5 py-2">
                  <dt className="flex min-w-0 flex-1 items-center gap-2.5 text-sm font-semibold">
                    <span aria-hidden className={cn("size-3.5 shrink-0 rounded-[5px]", r.swatch)} />
                    <span className="min-w-0">{r.label}</span>
                  </dt>
                  <dd className="figure-display shrink-0 text-lg">{formatINR(r.value)}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-3 rounded-2xl bg-[#25170e] px-4 py-3.5 text-[#fbefe2] dark:border-[1.5px] dark:border-white/10 dark:bg-[#0e0906]">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <span className="text-sm font-bold">Lands in your bank</span>
                <span className="figure-display text-mari text-[1.75rem] leading-tight">{formatINR(b.bankCredit)}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#fbefe2]/80">
                {hasGst ? (
                  <>
                    More than you keep because it includes {formatINR(b.gst)} GST, which you pay to the government with{" "}
                    <span className="whitespace-nowrap">GSTR-3B</span>.
                  </>
                ) : supplyType === "EXPORT" ? (
                  <>Export of services under LUT: zero-rated, no GST charged.</>
                ) : (
                  <>No GST is charged because you&apos;re not GST-registered.</>
                )}
                {b.tds > 0 && (
                  <>
                    {" "}The brand holds back {formatINR(b.tds)} as TDS. It&apos;s credited against your income tax, so you claim
                    it when you file your return.
                  </>
                )}
              </p>
            </div>

            <p className="text-muted-foreground mt-3 text-xs leading-relaxed font-medium">
              {hasGst ? (
                <>
                  Invoice value <span className="figure text-foreground">{formatINR(b.invoiceTotal)}</span>: {formatINR(b.taxable)}
                  {supplyType === "INTRA" ? (
                    <>
                      {" "}+ CGST {formatPercent(gstBps / 2)} {formatINR(b.cgst)} + SGST {formatPercent(gstBps / 2)} {formatINR(b.sgst)}
                    </>
                  ) : (
                    <>
                      {" "}+ IGST {formatPercent(gstBps)} {formatINR(b.igst)}
                    </>
                  )}
                  .
                </>
              ) : (
                <>
                  Invoice value <span className="figure text-foreground">{formatINR(b.invoiceTotal)}</span>.
                </>
              )}
              {b.agencyPaidSeparately && <> You invoice the full value and pay the agency {formatINR(b.agencyFee)} yourself.</>}
            </p>
          </div>
        </div>
      </div>
    </Panel>
  );
}

// ---- "Progress": the five steps from booking to money in the bank.

export type StepState = "done" | "late" | "todo";
export interface Step {
  label: string;
  state: StepState;
  sub: string;
}

const STATE_TEXT: Record<StepState, string> = { done: "done", late: "late", todo: "not yet" };

export function Tracker({ steps }: { steps: Step[] }) {
  return (
    <ol className="mt-5 grid grid-cols-5 items-start gap-1">
      {steps.map((s) => (
        <li key={s.label} className="flex min-w-0 flex-col items-center text-center">
          <span
            aria-hidden
            className={cn(
              "grid size-[1.875rem] place-items-center rounded-full border-2",
              s.state === "done" && "border-foreground bg-foreground text-background",
              s.state === "late" && "border-late-ink bg-late-ink text-white dark:border-late dark:bg-late dark:text-[#1a0f0a]",
              s.state === "todo" && "border-foreground/55 bg-card",
            )}
          >
            {s.state === "done" && <Check className="size-3.5" strokeWidth={3} />}
            {s.state === "late" && <AlertTriangle className="size-3.5" strokeWidth={2.4} />}
          </span>
          <span className={cn("mt-2 text-xs leading-tight font-bold sm:text-[0.8125rem]", s.state === "late" && "text-late-ink")}>
            {s.label}
            <span className="sr-only">: {STATE_TEXT[s.state]}</span>
          </span>
          <span className={cn("mt-0.5 text-[0.6875rem] leading-tight font-medium sm:text-xs", s.state === "late" ? "text-late-ink" : "text-muted-foreground")}>
            {s.sub}
          </span>
        </li>
      ))}
    </ol>
  );
}
