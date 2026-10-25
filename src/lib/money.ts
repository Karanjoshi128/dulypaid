// Money is integer paise everywhere in the app. These helpers convert at the
// edges (form input, display) and never let a float reach the database.

/** ₹2 crore. Postgres int4 holds up to ~₹2.14 crore in paise. */
export const MAX_PAISE = 2_000_000_000;

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

/** paise × basis points, rounded half-up to the paisa. 18% = 1800 bps. */
export function applyBps(paise: number, bps: number): number {
  return Math.round((paise * bps) / 10_000);
}

export function bpsToPercent(bps: number): number {
  return bps / 100;
}

export function percentToBps(percent: number): number {
  return Math.round(percent * 100);
}

/** "18%", "10.5%". */
export function formatPercent(bps: number): string {
  const v = bps / 100;
  return `${Number.isInteger(v) ? v : v.toFixed(2).replace(/0+$/, "")}%`;
}

/**
 * Parses what a creator might type for an amount, into paise:
 * "100000", "1,00,000", "₹ 1,00,000.50", "1.5L", "2 lakh", "85k", "1.2cr".
 * Returns null when it isn't a non-negative amount.
 */
export function parseAmount(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    return Number.isFinite(input) && input >= 0 ? rupeesToPaise(input) : null;
  }
  const raw = input.trim().toLowerCase().replace(/₹|rs\.?|inr|,|\s/g, "");
  if (!raw) return null;
  const m = /^(\d+(?:\.\d+)?)(k|thousand|l|lakh|lakhs|lac|lacs|cr|crore|crores)?$/.exec(raw);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] ?? "";
  const mult =
    unit === "k" || unit === "thousand"
      ? 1_000
      : ["l", "lakh", "lakhs", "lac", "lacs"].includes(unit)
        ? 1_00_000
        : ["cr", "crore", "crores"].includes(unit)
          ? 1_00_00_000
          : 1;
  const paise = rupeesToPaise(n * mult);
  return Number.isFinite(paise) ? paise : null;
}

const inrWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const inrPaise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const plainWhole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const plainPaise = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * ₹1,00,000 (Indian grouping). Paise are shown only when present, unless
 * `paise: true` forces them (invoices).
 */
export function formatINR(
  paise: number,
  opts: { paise?: boolean; sign?: boolean; symbol?: boolean } = {},
): string {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  const showPaise = opts.paise || abs % 100 !== 0;
  const symbol = opts.symbol !== false;
  const body = symbol
    ? (showPaise ? inrPaise : inrWhole).format(abs / 100)
    : (showPaise ? plainPaise : plainWhole).format(abs / 100);
  if (neg) return `−${body}`;
  if (opts.sign && paise > 0) return `+${body}`;
  return body;
}

/** ₹85,000 · ₹12.5L · ₹1.25Cr: for tiles and charts. */
export function formatINRCompact(paise: number): string {
  const neg = paise < 0;
  const rupees = Math.abs(paise) / 100;
  let out: string;
  if (rupees >= 1_00_00_000) {
    out = `₹${trim(rupees / 1_00_00_000)}Cr`;
  } else if (rupees >= 1_00_000) {
    out = `₹${trim(rupees / 1_00_000)}L`;
  } else {
    out = inrWhole.format(Math.round(rupees));
  }
  return neg ? `−${out}` : out;
}

function trim(n: number): string {
  return n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1).replace(/\.0$/, "") : n.toFixed(2).replace(/\.?0+$/, "");
}

/** The number for an <input>: 100000 or 100000.5, no grouping. */
// Inputs show Indian grouping (1,00,000) like everything else; parseAmount reads the commas back.
const inputWhole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inputPaise = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function paiseToInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return "";
  const r = paise / 100;
  return Number.isInteger(r) ? inputWhole.format(r) : inputPaise.format(r);
}

// ---- Amount in words, Indian system (lakh, crore), for invoices.

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
  "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below100(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}

function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? below100(r) : ""].filter(Boolean).join(" ");
}

function integerWords(n: number): string {
  if (n === 0) return "Zero";
  const crore = Math.floor(n / 1_00_00_000);
  const lakh = Math.floor((n % 1_00_00_000) / 1_00_000);
  const thousand = Math.floor((n % 1_00_000) / 1_000);
  const rest = n % 1_000;
  return [
    crore ? `${integerWords(crore)} Crore` : "",
    lakh ? `${below100(lakh)} Lakh` : "",
    thousand ? `${below100(thousand)} Thousand` : "",
    rest ? below1000(rest) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** "Rupees Ninety Four Thousand Four Hundred and Fifty Paise Only". */
export function amountInWords(paise: number): string {
  const rupees = Math.floor(Math.abs(paise) / 100);
  const p = Math.abs(paise) % 100;
  return `Rupees ${integerWords(rupees)}${p ? ` and ${below100(p)} Paise` : ""} Only`;
}
