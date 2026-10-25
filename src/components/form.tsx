"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatINR, paiseToInput, parseAmount } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Label + control + hint/error. The message's id is `${htmlFor}-msg`, for aria-describedby. */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  className,
  children,
  optional,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
  optional?: boolean;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="flex items-baseline justify-between gap-2 text-[0.8125rem] font-medium">
        <span>{label}</span>
        {optional && <span className="text-muted-foreground text-xs font-normal">Optional</span>}
      </label>
      {children}
      {error ? (
        <p id={htmlFor && `${htmlFor}-msg`} aria-live="polite" className="text-late-ink text-xs">
          {error}
        </p>
      ) : hint ? (
        <p id={htmlFor && `${htmlFor}-msg`} className="text-muted-foreground text-xs leading-relaxed">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A styled native <select>. Native pickers are the best UX on phones and
 * work with every keyboard and screen reader.
 */
export function NativeSelect({
  className,
  children,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select
        {...props}
        className="border-input bg-card text-foreground hover:border-[color-mix(in_oklch,var(--input),var(--foreground)_12%)] focus-visible:border-ring focus-visible:ring-ring/15 h-9 w-full min-w-0 appearance-none truncate rounded-lg border py-1 pr-8 pl-3 text-base shadow-[0_1px_1px_0_rgb(0_0_0/0.03)] transition-[color,border-color,box-shadow] outline-none focus-visible:ring-4 disabled:opacity-50 md:text-sm"
      >
        {children}
      </select>
      <ChevronDown className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2" />
    </div>
  );
}

/**
 * Money input. Holds paise; accepts "1,00,000", "1.5L", "85k". Shows the
 * parsed value in Indian format under the field when it differs from the text.
 */
export function MoneyInput({
  value,
  onChange,
  id,
  placeholder = "0",
  className,
  autoFocus,
  disabled,
  "aria-invalid": ariaInvalid,
}: {
  value: number | null;
  onChange: (paise: number | null) => void;
  id?: string;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  "aria-invalid"?: boolean;
}) {
  const [text, setText] = useState(() => paiseToInput(value));
  const [focused, setFocused] = useState(false);
  // Keep the text in sync when the value changes from outside (e.g. AI import).
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (parseAmount(text) !== value) setText(paiseToInput(value));
  }
  const parsed = parseAmount(text);
  const showHint = text.trim() !== "" && parsed !== null && /[a-z]/i.test(text);

  return (
    <div className={cn("relative", className)}>
      <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
        ₹
      </span>
      <Input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        aria-invalid={ariaInvalid || (text.trim() !== "" && parsed === null) || undefined}
        placeholder={placeholder}
        value={text}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          if (parsed !== null) setText(paiseToInput(parsed));
        }}
        onChange={(e) => {
          setText(e.target.value);
          const p = parseAmount(e.target.value);
          onChange(e.target.value.trim() === "" ? null : p);
        }}
        className="figure pl-7"
      />
      {showHint && focused && (
        <span className="text-muted-foreground figure pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs">
          = {formatINR(parsed!)}
        </span>
      )}
    </div>
  );
}

/** Percent input that stores basis points. */
export function PercentInput({
  bps,
  onChange,
  id,
  max = 100,
  className,
  disabled,
}: {
  bps: number;
  onChange: (bps: number) => void;
  id?: string;
  max?: number;
  className?: string;
  disabled?: boolean;
}) {
  const [text, setText] = useState(() => String(bps / 100));
  const [last, setLast] = useState(bps);
  if (bps !== last) {
    setLast(bps);
    if (Math.round(Number(text) * 100) !== bps) setText(String(bps / 100));
  }
  return (
    <div className={cn("relative", className)}>
      <Input
        id={id}
        inputMode="decimal"
        disabled={disabled}
        value={text}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.]/g, "");
          setText(raw);
          const n = Number(raw);
          if (raw !== "" && Number.isFinite(n)) onChange(Math.round(Math.min(max, Math.max(0, n)) * 100));
          if (raw === "") onChange(0);
        }}
        className="figure pr-8"
      />
      <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm">
        %
      </span>
    </div>
  );
}

export function DateInput({
  value,
  onChange,
  id,
  className,
  min,
  max,
}: {
  value: string | null;
  onChange: (iso: string | null) => void;
  id?: string;
  className?: string;
  min?: string;
  max?: string;
}) {
  return (
    <Input
      id={id}
      type="date"
      min={min}
      max={max}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      className={cn("figure", className)}
    />
  );
}

/** Segmented toggle for 2-4 options. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "default",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  className?: string;
  size?: "sm" | "default";
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      className={cn(
        "bg-muted inline-flex w-full rounded-lg p-[3px] sm:w-auto",
        size === "sm" ? "h-8" : "h-9",
        className,
      )}
    >
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "relative flex flex-1 cursor-pointer items-center justify-center rounded-md px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors select-none",
            value === o.value
              ? "bg-card text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_0_rgb(0_0_0/0.06)]"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            className="sr-only"
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}
