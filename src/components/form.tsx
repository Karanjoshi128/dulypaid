"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { addDays, addMonths, formatDay, isISODate, todayISO } from "@/lib/dates";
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
        className="border-input bg-card text-foreground hover:border-[color-mix(in_oklch,var(--input),var(--foreground)_12%)] focus-visible:border-ring focus-visible:ring-ring/15 h-10 w-full min-w-0 appearance-none truncate rounded-[12px] border-[1.5px] py-1 pr-8 pl-3 text-base transition-[color,border-color,box-shadow] outline-none focus-visible:ring-4 disabled:opacity-50 md:text-sm"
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

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_LONG = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "long", year: "numeric" });
const DAY_LONG = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/**
 * Reads a typed date, day first as people write it in India: "19 Dec 2026",
 * "19/12/2026", "19-12-26", "19 dec" (this year) or "2026-12-19".
 */
export function parseTypedDate(text: string, today = todayISO()): string | null {
  const s = text.trim().toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ");
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return isISODate(s as unknown) ? s : null;
  const thisYear = Number(today.slice(0, 4));
  const year = (y: string | undefined) => {
    if (!y) return thisYear;
    const n = Number(y);
    return y.length <= 2 ? 2000 + n : n;
  };
  // With no year, take the nearest one: "12 Jan" typed in December means next month.
  const build = (y: string | undefined, month: number, day: number) => {
    let iso = toISO(year(y), month, day);
    if (!y && isISODate(iso as unknown) && iso < addMonths(today, -6)) iso = toISO(thisYear + 1, month, day);
    return isISODate(iso as unknown) ? iso : null;
  };
  let m = s.match(/^(\d{1,2})[\s/.-](\d{1,2})(?:[\s/.-](\d{2}|\d{4}))?$/);
  if (m) return build(m[3], Number(m[2]), Number(m[1]));
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s/.-]?([a-z]{3,9})\.?(?:[\s/.-](\d{2}|\d{4}))?$/);
  const dm = m ? { d: m[1], mon: m[2], y: m[3] } : null;
  const m2 = dm ? null : s.match(/^([a-z]{3,9})\.?[\s/.-]?(\d{1,2})(?:st|nd|rd|th)?(?:[\s/.-](\d{2}|\d{4}))?$/);
  const parts = dm ?? (m2 ? { d: m2[2], mon: m2[1], y: m2[3] } : null);
  if (!parts) return null;
  const month = MONTHS.findIndex((x) => parts.mon.startsWith(x)) + 1;
  if (!month) return null;
  return build(parts.y, month, Number(parts.d));
}

/**
 * Date field that shows "19 Dec 2026" whatever the browser's locale. Type a
 * date (day first) or pick one from the calendar. Value is an ISO day.
 */
export function DateInput({
  value,
  onChange,
  id,
  className,
  min,
  max,
  required,
  "aria-invalid": ariaInvalid,
}: {
  value: string | null;
  onChange: (iso: string | null) => void;
  id?: string;
  className?: string;
  min?: string;
  max?: string;
  /** Hides "Clear" and ignores an emptied field. */
  required?: boolean;
  "aria-invalid"?: boolean;
}) {
  // While the field is being typed in, `draft` holds the raw text.
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const calId = useId();
  const inRange = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
  const draftInvalid = draft !== null && draft.trim() !== "" && !(parseTypedDate(draft) && inRange(parseTypedDate(draft)!));

  function commit(): boolean {
    if (draft === null) return false;
    const changed = draft.trim() !== (value ? formatDay(value) : "");
    if (draft.trim() === "") {
      if (!required && value !== null) onChange(null);
      setDraft(null);
      return changed;
    }
    const iso = parseTypedDate(draft);
    if (iso && inRange(iso)) {
      if (iso !== value) onChange(iso);
      setDraft(null);
    }
    return changed;
  }

  return (
    <div className={cn("relative", className)}>
      <Input
        id={id}
        type="text"
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        placeholder="DD Mon YYYY"
        aria-invalid={ariaInvalid || draftInvalid || undefined}
        title={draftInvalid ? "Type a date like 19 Dec 2026, or pick one from the calendar" : undefined}
        value={draft ?? (value ? formatDay(value) : "")}
        onFocus={(e) => {
          setDraft(e.target.value);
          e.target.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && commit()) e.preventDefault();
          if (e.key === "ArrowDown" && e.altKey) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="figure pr-11"
      />
      <Popover
        open={open}
        onOpenChange={(o) => {
          if (o) commit();
          setOpen(o);
        }}
      >
        <PopoverTrigger
          aria-label={value ? `Choose date, ${formatDay(value)} selected` : "Choose date"}
          className="text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:ring-ring/40 absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-[9px] outline-none focus-visible:ring-3"
        >
          <CalendarDays className="size-4" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-auto p-3"
          initialFocus={() => document.getElementById(calId)?.querySelector<HTMLElement>('[data-iso][tabindex="0"]') ?? true}
        >
          <Calendar
            id={calId}
            value={value}
            min={min}
            max={max}
            required={required}
            onPick={(iso) => {
              setDraft(null);
              if (iso !== value) onChange(iso);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

function Calendar({
  id,
  value,
  min,
  max,
  required,
  onPick,
}: {
  id: string;
  value: string | null;
  min?: string;
  max?: string;
  required?: boolean;
  onPick: (iso: string | null) => void;
}) {
  const today = todayISO();
  const [focused, setFocused] = useState(() => value ?? (max && today > max ? max : min && today < min ? min : today));
  const gridRef = useRef<HTMLDivElement>(null);
  const keyNav = useRef(false);
  const labelId = useId();
  const disabled = (iso: string) => Boolean((min && iso < min) || (max && iso > max));

  // Move real focus with the roving day, but only after keyboard moves.
  useEffect(() => {
    if (!keyNav.current) return;
    keyNav.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${focused}"]`)?.focus();
  }, [focused]);

  const [y, m] = focused.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = first.getUTCDay();
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysIn }, (_, i) => toISO(y, m, i + 1)),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const go = (iso: string, fromKeys = false) => {
    keyNav.current = fromKeys;
    setFocused(iso);
  };

  function onKeyDown(e: React.KeyboardEvent) {
    const dow = new Date(`${focused}T00:00:00Z`).getUTCDay();
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      Home: () => addDays(focused, -dow),
      End: () => addDays(focused, 6 - dow),
      PageUp: () => addMonths(focused, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, e.shiftKey ? 12 : 1),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    go(move(), true);
  }

  return (
    <div id={id} className="w-[17.5rem] max-w-[calc(100vw-2.5rem)]">
      <div className="flex items-center justify-between gap-2 pb-2">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => go(addMonths(focused, -1))}
          className="hover:bg-accent focus-visible:ring-ring/40 grid size-9 place-items-center rounded-[10px] outline-none focus-visible:ring-3"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div id={labelId} aria-live="polite" className="text-sm font-bold">
          {MONTH_LONG.format(first)}
        </div>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => go(addMonths(focused, 1))}
          className="hover:bg-accent focus-visible:ring-ring/40 grid size-9 place-items-center rounded-[10px] outline-none focus-visible:ring-3"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div ref={gridRef} role="grid" aria-labelledby={labelId} onKeyDown={onKeyDown} className="text-center">
        <div role="row" className="grid grid-cols-7">
          {WEEKDAYS.map((d, i) => (
            <div key={d} role="columnheader" aria-label={WEEKDAYS_LONG[i]} className="text-muted-foreground py-1 text-[0.6875rem] font-bold">
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} role="row" className="grid grid-cols-7">
            {week.map((iso, di) =>
              iso ? (
                <div key={iso} role="gridcell" aria-selected={iso === value}>
                  <button
                    type="button"
                    data-iso={iso}
                    tabIndex={iso === focused ? 0 : -1}
                    disabled={disabled(iso)}
                    aria-label={DAY_LONG.format(new Date(`${iso}T00:00:00Z`)).replace(/,/g, "")}
                    aria-current={iso === today ? "date" : undefined}
                    aria-pressed={iso === value}
                    onClick={() => onPick(iso)}
                    onFocus={() => iso !== focused && setFocused(iso)}
                    className={cn(
                      "figure mx-auto grid size-9 place-items-center rounded-[10px] text-sm outline-none transition-colors",
                      "focus-visible:ring-ring/50 focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-35",
                      iso === value ? "bg-foreground text-background font-bold" : "hover:bg-accent",
                      iso === today && iso !== value && "text-brand-ink font-bold underline decoration-2 underline-offset-4",
                    )}
                  >
                    {Number(iso.slice(8))}
                  </button>
                </div>
              ) : (
                <div key={`e${wi}-${di}`} role="gridcell" />
              ),
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
        <button
          type="button"
          disabled={disabled(today)}
          onClick={() => onPick(today)}
          className="hover:bg-accent focus-visible:ring-ring/40 h-8 rounded-[9px] px-2.5 text-xs font-bold outline-none focus-visible:ring-3 disabled:opacity-40"
        >
          Today
        </button>
        {!required && value && (
          <button
            type="button"
            onClick={() => onPick(null)}
            className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring/40 h-8 rounded-[9px] px-2.5 text-xs font-bold outline-none focus-visible:ring-3"
          >
            Clear
          </button>
        )}
      </div>
    </div>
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
