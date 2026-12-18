import { formatINR, formatPercent } from "@/lib/money";
import type { Breakdown } from "@/lib/finance";
import type { SupplyType } from "@/lib/gst";
import { cn } from "@/lib/utils";

/**
 * The financial breakdown of a deal, as the creator thinks about it: the deal
 * amount, what the agency and the taxman take, what's actually yours, and what
 * should land in the bank. GST sits in its own box because it was never yours.
 */
export function BreakdownCard({
  b,
  agencyFeeBps,
  tdsBps,
  gstBps,
  supplyType,
  eyebrow,
  className,
  compact = false,
}: {
  b: Breakdown;
  agencyFeeBps: number;
  tdsBps: number;
  gstBps: number;
  supplyType: SupplyType;
  eyebrow?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  const hasAgency = b.agencyFee > 0;
  const hasGst = supplyType === "INTRA" || supplyType === "INTER";
  return (
    <div className={cn("bg-card overflow-hidden rounded-[22px] border-[1.5px]", className)}>
      <div className={cn("pr-5 pl-10 sm:pr-6", compact ? "pt-4 pb-3" : "pt-5 pb-4")}>
        <div className="label-caps">{eyebrow ?? "Financial breakdown"}</div>
        <dl className="mt-3 space-y-0.5 text-sm">
          <Row label="Deal amount" hint="before GST" value={formatINR(b.amount)} />
          {hasAgency && (
            <Row
              label={`Agency fee · ${formatPercent(agencyFeeBps)}`}
              hint={b.agencyPaidSeparately ? "you pay it separately" : "kept by your agency"}
              value={formatINR(-b.agencyFee)}
              neg
            />
          )}
          {hasAgency && !b.agencyPaidSeparately && <Row label="Amount after agency fee" value={formatINR(b.taxable)} />}
          {b.tds > 0 && (
            <Row
              label={`TDS · ${formatPercent(tdsBps)}`}
              hint={
                hasAgency && !b.agencyPaidSeparately
                  ? "held back by the brand, on the amount after agency fee"
                  : "held back by the brand, counts towards your income tax"
              }
              value={formatINR(-b.tds)}
              neg
            />
          )}
          <div className="border-foreground/15 mt-2 flex items-baseline justify-between gap-4 border-t pt-3">
            <dt>
              <span className="font-semibold">You keep</span>
              <span className="text-muted-foreground block text-xs">your earnings, after fees and TDS</span>
            </dt>
            <dd className="figure double-rule text-lg font-semibold">{formatINR(b.netReceivable)}</dd>
          </div>
        </dl>
      </div>

      {hasGst ? (
        <div className={cn("bg-muted/45 border-t pr-5 pl-10 sm:pr-6", compact ? "py-3" : "py-4")}>
          <div className="label-caps">GST · shown separately</div>
          <dl className="mt-2 space-y-0.5 text-sm">
            <Row label="Taxable value" value={formatINR(b.taxable)} />
            {supplyType === "INTRA" ? (
              <>
                <Row label={`CGST · ${formatPercent(gstBps / 2)}`} value={formatINR(b.cgst, { sign: true })} />
                <Row label={`SGST · ${formatPercent(gstBps / 2)}`} value={formatINR(b.sgst, { sign: true })} />
              </>
            ) : (
              <Row label={`IGST · ${formatPercent(gstBps)}`} value={formatINR(b.igst, { sign: true })} />
            )}
            <Row label="Total invoice value" value={formatINR(b.invoiceTotal)} strong />
          </dl>
        </div>
      ) : (
        <div className="bg-muted/45 text-muted-foreground border-t py-3 pr-5 pl-10 text-xs sm:pr-6">
          {supplyType === "EXPORT"
            ? "Export of services under LUT: zero-rated, no GST charged."
            : "No GST is charged because you're not GST-registered."}
        </div>
      )}

      <div className="bg-foreground text-background flex items-center justify-between gap-4 py-3.5 pr-5 pl-10 sm:pr-6">
        <div>
          <div className="text-sm font-medium">Lands in your bank</div>
          <div className="text-background/70 text-xs">
            {hasGst && b.gst > 0
              ? `includes ${formatINR(b.gst)} GST you pay to the government`
              : b.tds > 0
                ? "invoice total minus TDS"
                : "invoice total"}
          </div>
        </div>
        <div className="figure text-lg font-semibold">{formatINR(b.bankCredit)}</div>
      </div>

      {!compact && ((hasGst && b.gst > 0) || b.tds > 0) && (
        <p className="text-muted-foreground border-t py-3 pr-5 pl-10 text-xs leading-relaxed sm:pr-6">
          {hasGst && b.gst > 0 && (
            <>
              Your bank gets more than you keep because the {formatINR(b.gst)} GST passes through you: you pay it to the
              government when you file GST.{" "}
            </>
          )}
          {b.tds > 0 && (
            <>
              The {formatINR(b.tds)} TDS isn&apos;t lost. It&apos;s credited against your income tax, so you claim it when you
              file your return.
            </>
          )}
        </p>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  hint,
  neg,
  strong,
}: {
  label: string;
  value: string;
  hint?: string;
  neg?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className={cn("min-w-0", strong ? "font-semibold" : "text-muted-foreground")}>
        <span className={cn(!strong && "text-foreground/80")}>{label}</span>
        {hint && <span className="text-muted-foreground block text-xs">{hint}</span>}
      </dt>
      <dd className={cn("figure shrink-0", neg && "text-late-ink", strong && "font-semibold")}>{value}</dd>
    </div>
  );
}
