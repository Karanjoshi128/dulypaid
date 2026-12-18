// A brand's statement of account as a running ledger: invoices raise what the
// brand owes, payments received and TDS deducted bring it down. Pure, so the
// page and the tests agree. Days are ISO strings, money is paise.

export interface LedgerInvoice {
  id: string;
  number: string | null;
  issueOn: string;
  dueOn: string | null;
  total: number;
  title: string | null;
}

export interface LedgerPayment {
  id: string;
  receivedOn: string;
  amount: number;
  tdsDeducted: number;
  mode: string;
  reference: string | null;
  /** Number of the invoice the payment was recorded against, if any. */
  invoiceNumber: string | null;
}

export interface LedgerRow {
  kind: "invoice" | "payment";
  id: string;
  date: string;
  invoiceNumber: string | null;
  dueOn: string | null;
  title: string | null;
  mode: string | null;
  reference: string | null;
  /** Invoice total (Dr). */
  invoiced: number;
  /** Credited to the bank (Cr). */
  received: number;
  /** TDS the brand deducted (Cr). */
  tds: number;
  /** What the brand owes after this row. */
  balance: number;
}

export interface Ledger {
  opening: number;
  rows: LedgerRow[];
  totals: { invoiced: number; received: number; tds: number };
  closing: number;
}

export function buildLedger(
  invoices: LedgerInvoice[],
  payments: LedgerPayment[],
  range: { start: string; end: string } | null,
): Ledger {
  const all: Omit<LedgerRow, "balance">[] = [
    ...invoices.map((i) => ({
      kind: "invoice" as const,
      id: i.id,
      date: i.issueOn,
      invoiceNumber: i.number,
      dueOn: i.dueOn,
      title: i.title,
      mode: null,
      reference: null,
      invoiced: i.total,
      received: 0,
      tds: 0,
    })),
    ...payments.map((p) => ({
      kind: "payment" as const,
      id: p.id,
      date: p.receivedOn,
      invoiceNumber: p.invoiceNumber,
      dueOn: null,
      title: null,
      mode: p.mode,
      reference: p.reference,
      invoiced: 0,
      received: p.amount,
      tds: p.tdsDeducted,
    })),
  ];
  // Oldest first; on the same day the invoice comes before the money against it.
  all.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.kind === b.kind ? 0 : a.kind === "invoice" ? -1 : 1));

  let opening = 0;
  const rows: LedgerRow[] = [];
  const totals = { invoiced: 0, received: 0, tds: 0 };
  let balance = 0;
  for (const r of all) {
    const delta = r.invoiced - r.received - r.tds;
    if (range && r.date < range.start) {
      opening += delta;
      balance += delta;
      continue;
    }
    if (range && r.date > range.end) continue;
    balance += delta;
    totals.invoiced += r.invoiced;
    totals.received += r.received;
    totals.tds += r.tds;
    rows.push({ ...r, balance });
  }
  return { opening, rows, totals, closing: opening + totals.invoiced - totals.received - totals.tds };
}
