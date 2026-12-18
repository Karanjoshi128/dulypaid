import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { describePayer, median, settledOn, summarisePayer, type PayerInvoiceInput } from "@/lib/server/payer-history";
import { buildLedger } from "@/app/(app)/brands/[id]/statement/ledger";

const inv = (o: Partial<PayerInvoiceInput> & { payments?: PayerInvoiceInput["payments"] }): PayerInvoiceInput => ({
  total: 118_000_00,
  issueOn: "2026-06-01",
  dueOn: "2026-07-16",
  payments: [],
  ...o,
});

describe("settledOn", () => {
  it("is the day received + TDS first reaches the total", () => {
    const i = inv({
      payments: [
        { receivedOn: "2026-08-10", amount: 50_000_00, tdsDeducted: 0 },
        { receivedOn: "2026-07-01", amount: 58_000_00, tdsDeducted: 10_000_00 },
      ],
    });
    expect(settledOn(i)).toBe("2026-08-10");
  });
  it("allows the ₹1 tolerance and returns null while money is owed", () => {
    expect(settledOn(inv({ payments: [{ receivedOn: "2026-07-01", amount: 117_999_50, tdsDeducted: 0 }] }))).toBe("2026-07-01");
    expect(settledOn(inv({ payments: [{ receivedOn: "2026-07-01", amount: 100_000_00, tdsDeducted: 0 }] }))).toBeNull();
  });
});

describe("median", () => {
  it("handles odd and even counts", () => {
    expect(median([52, 10, 30])).toBe(30);
    expect(median([10, 31])).toBe(21);
  });
});

describe("summarisePayer", () => {
  const today = "2026-12-19";
  it("is null until an invoice is settled", () => {
    expect(summarisePayer("b", [inv({})], today)).toBeNull();
  });
  it("computes median days, on-time rate and open/overdue counts", () => {
    const h = summarisePayer(
      "b",
      [
        // 30 days, due 45 → on time
        inv({ issueOn: "2026-04-01", dueOn: "2026-05-16", payments: [{ receivedOn: "2026-05-01", amount: 118_000_00, tdsDeducted: 0 }] }),
        // 52 days, due 45 → 7 late
        inv({ issueOn: "2026-05-01", dueOn: "2026-06-15", payments: [{ receivedOn: "2026-06-22", amount: 108_000_00, tdsDeducted: 10_000_00 }] }),
        // 60 days, no due date
        inv({ issueOn: "2026-06-01", dueOn: null, payments: [{ receivedOn: "2026-07-31", amount: 118_000_00, tdsDeducted: 0 }] }),
        // open and past due
        inv({ issueOn: "2026-10-01", dueOn: "2026-11-15" }),
        // open, not due yet
        inv({ issueOn: "2026-12-01", dueOn: "2027-01-15" }),
      ],
      today,
    )!;
    expect(h.invoices).toBe(3);
    expect(h.medianDays).toBe(52);
    expect(h.withDue).toBe(2);
    expect(h.onTime).toBe(1);
    expect(h.lowSample).toBe(false);
    expect(h.open).toBe(2);
    expect(h.overdueNow).toBe(1);
    expect(h.lastPaidOn).toBe("2026-07-31");
    expect(describePayer(h)).toEqual({
      headline: "Usually pays 52 days after the invoice",
      onTime: "1 of 2 on time",
      basis: "Based on 3 paid invoices",
      short: "52d · 1/2 on time",
    });
  });
  it("labels a single invoice honestly and treats advances as day 0", () => {
    const h = summarisePayer(
      "b",
      [inv({ issueOn: "2026-06-10", payments: [{ receivedOn: "2026-06-01", amount: 118_000_00, tdsDeducted: 0 }] })],
      today,
    )!;
    expect(h.lowSample).toBe(true);
    expect(h.medianDays).toBe(0);
    const d = describePayer(h);
    expect(d.headline).toBe("Paid on the invoice date");
    expect(d.basis).toBe("Based on 1 paid invoice");
    expect(d.onTime).toBe("on time");
    expect(d.short).toBe("0d · on time");
  });
  it("says how late a single invoice was", () => {
    const h = summarisePayer(
      "b",
      [inv({ issueOn: "2026-06-27", dueOn: "2026-08-10", payments: [{ receivedOn: "2026-08-14", amount: 118_000_00, tdsDeducted: 0 }] })],
      today,
    )!;
    expect(describePayer(h).onTime).toBe("4 days late");
  });
});

describe("buildLedger", () => {
  const invoices = [
    { id: "i1", number: "INV/25-26/009", issueOn: "2026-02-10", dueOn: "2026-03-27", total: 100_000_00, title: null },
    { id: "i2", number: "INV/26-27/001", issueOn: "2026-05-01", dueOn: "2026-06-15", total: 118_000_00, title: "Reel" },
  ];
  const payments = [
    { id: "p1", receivedOn: "2026-04-05", amount: 90_000_00, tdsDeducted: 10_000_00, mode: "UPI", reference: null, invoiceNumber: "INV/25-26/009" },
    { id: "p2", receivedOn: "2026-05-01", amount: 50_000_00, tdsDeducted: 0, mode: "BANK_TRANSFER", reference: "UTR1", invoiceNumber: "INV/26-27/001" },
  ];

  it("carries an opening balance and runs the balance within the FY", () => {
    const l = buildLedger(invoices, payments, { start: "2026-04-01", end: "2027-03-31" });
    expect(l.opening).toBe(100_000_00);
    expect(l.rows.map((r) => [r.id, r.balance])).toEqual([
      ["p1", 0],
      ["i2", 118_000_00],
      ["p2", 68_000_00],
    ]);
    expect(l.totals).toEqual({ invoiced: 118_000_00, received: 140_000_00, tds: 10_000_00 });
    expect(l.closing).toBe(68_000_00);
  });

  it("covers everything when no range is given", () => {
    const l = buildLedger(invoices, payments, null);
    expect(l.opening).toBe(0);
    expect(l.rows).toHaveLength(4);
    expect(l.closing).toBe(68_000_00);
  });
});
