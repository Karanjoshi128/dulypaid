import { describe, expect, it } from "vitest";
import { computeBreakdown, gstSplit, invoiceTotals, tdsBpsFor } from "@/lib/finance";
import { rupeesToPaise as r } from "@/lib/money";

describe("computeBreakdown", () => {
  it("reproduces the reel: ₹1 lakh, 20% agency, 10% TDS, 18% GST", () => {
    const b = computeBreakdown({
      amount: r(100000),
      agencyFeeBps: 2000,
      agencyFeeMode: "DEDUCTED",
      tdsBps: 1000,
      gstBps: 1800,
      supplyType: "INTRA",
    });
    expect(b.agencyFee).toBe(r(20000));
    expect(b.taxable).toBe(r(80000));
    expect(b.tds).toBe(r(8000));
    expect(b.netReceivable).toBe(r(72000));
    expect(b.gst).toBe(r(14400));
    expect(b.cgst).toBe(r(7200));
    expect(b.sgst).toBe(r(7200));
    expect(b.invoiceTotal).toBe(r(94400));
    expect(b.bankCredit).toBe(r(86400));
    expect(b.agencyPaidSeparately).toBe(false);
  });

  it("inter-state puts all GST in IGST", () => {
    const b = computeBreakdown({
      amount: r(80000),
      agencyFeeBps: 0,
      agencyFeeMode: "DEDUCTED",
      tdsBps: 1000,
      gstBps: 1800,
      supplyType: "INTER",
    });
    expect(b.igst).toBe(r(14400));
    expect(b.cgst + b.sgst).toBe(0);
    expect(b.invoiceTotal).toBe(r(94400));
  });

  it("'I pay the agency' invoices the full amount and subtracts the fee from earnings", () => {
    const b = computeBreakdown({
      amount: r(100000),
      agencyFeeBps: 2000,
      agencyFeeMode: "PAID_BY_ME",
      tdsBps: 1000,
      gstBps: 1800,
      supplyType: "INTRA",
    });
    expect(b.taxable).toBe(r(100000));
    expect(b.tds).toBe(r(10000));
    expect(b.invoiceTotal).toBe(r(118000));
    expect(b.bankCredit).toBe(r(108000));
    expect(b.netReceivable).toBe(r(70000));
    expect(b.agencyPaidSeparately).toBe(true);
  });

  it("not GST-registered or export means no GST", () => {
    for (const supplyType of ["NONE", "EXPORT"] as const) {
      const b = computeBreakdown({
        amount: r(50000),
        agencyFeeBps: 0,
        agencyFeeMode: "DEDUCTED",
        tdsBps: 0,
        gstBps: 1800,
        supplyType,
      });
      expect(b.gst).toBe(0);
      expect(b.invoiceTotal).toBe(r(50000));
      expect(b.bankCredit).toBe(r(50000));
    }
  });

  it("keeps paise exact and CGST equal to SGST on odd amounts", () => {
    const b = computeBreakdown({
      amount: r(100001),
      agencyFeeBps: 0,
      agencyFeeMode: "DEDUCTED",
      tdsBps: 1000,
      gstBps: 1800,
      supplyType: "INTRA",
    });
    expect(b.cgst).toBe(b.sgst);
    expect(b.gst).toBe(b.cgst * 2);
    expect(b.cgst).toBe(900009); // ₹9,000.09
    expect(b.tds).toBe(1000010);
    expect(Number.isInteger(b.invoiceTotal)).toBe(true);
  });

  it("treats a negative amount as zero", () => {
    const b = computeBreakdown({
      amount: -500,
      agencyFeeBps: 1000,
      agencyFeeMode: "DEDUCTED",
      tdsBps: 1000,
      gstBps: 1800,
      supplyType: "INTRA",
    });
    expect(b.invoiceTotal).toBe(0);
  });
});

describe("gstSplit / invoiceTotals", () => {
  it("zero rate yields nothing", () => {
    expect(gstSplit(r(1000), 0, "INTRA").gst).toBe(0);
  });
  it("invoice totals include expected TDS and bank credit", () => {
    const t = invoiceTotals(r(80000), 1800, "INTRA", 1000);
    expect(t.total).toBe(r(94400));
    expect(t.tdsExpected).toBe(r(8000));
    expect(t.bankCredit).toBe(r(86400));
  });
});

describe("tdsBpsFor", () => {
  it("uses preset rates and clamps custom ones", () => {
    expect(tdsBpsFor("PROFESSIONAL_10", 0)).toBe(1000);
    expect(tdsBpsFor("CONTRACT_1", 999)).toBe(100);
    expect(tdsBpsFor("CUSTOM", 750)).toBe(750);
    expect(tdsBpsFor("CUSTOM", 20000)).toBe(10000);
    expect(tdsBpsFor("nonsense", 300)).toBe(300);
  });
});
