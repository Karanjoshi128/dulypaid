import { describe, expect, it } from "vitest";
import {
  amountInWords,
  formatINR,
  formatINRCompact,
  formatPercent,
  parseAmount,
  paiseToInput,
} from "@/lib/money";
import {
  addDays,
  addMonths,
  diffDays,
  endOfMonth,
  formatDay,
  fyMonths,
  fyOf,
  fyQuarter,
  fyRange,
  isISODate,
  isValidFY,
  todayISO,
} from "@/lib/dates";
import { formatInvoiceNumber, isValidInvoiceNumber, normalizePrefix } from "@/lib/invoice-number";
import { isValidGSTIN, isValidIFSC, isValidPAN, supplyTypeFor } from "@/lib/gst";
import { msmeInterest } from "@/lib/msme";

describe("money", () => {
  it("formats with Indian grouping", () => {
    expect(formatINR(10000000)).toBe("₹1,00,000");
    expect(formatINR(9440050)).toBe("₹94,400.50");
    expect(formatINR(-2000000)).toBe("−₹20,000");
    expect(formatINR(1440000, { sign: true })).toBe("+₹14,400");
    expect(formatINR(10000000, { paise: true })).toBe("₹1,00,000.00");
  });

  it("formats compactly", () => {
    expect(formatINRCompact(8500000)).toBe("₹85,000");
    expect(formatINRCompact(125000000)).toBe("₹12.5L");
    expect(formatINRCompact(1250000000)).toBe("₹1.25Cr");
    expect(formatINRCompact(10000000)).toBe("₹1L");
  });

  it("parses what creators type", () => {
    expect(parseAmount("1,00,000")).toBe(10000000);
    expect(parseAmount("₹ 94,400.50")).toBe(9440050);
    expect(parseAmount("1.5L")).toBe(15000000);
    expect(parseAmount("2 lakh")).toBe(20000000);
    expect(parseAmount("85k")).toBe(8500000);
    expect(parseAmount("1.2cr")).toBe(1200000000);
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount(250)).toBe(25000);
  });

  it("round-trips input values", () => {
    expect(paiseToInput(10000000)).toBe("1,00,000");
    expect(paiseToInput(9440050)).toBe("94,400.50");
    expect(paiseToInput(0)).toBe("0");
    expect(paiseToInput(null)).toBe("");
    for (const p of [0, 50, 10000000, 9440050, 1234567890]) expect(parseAmount(paiseToInput(p))).toBe(p);
  });

  it("writes amounts in words, Indian style", () => {
    expect(amountInWords(9440000)).toBe("Rupees Ninety Four Thousand Four Hundred Only");
    expect(amountInWords(12345678950)).toBe(
      "Rupees Twelve Crore Thirty Four Lakh Fifty Six Thousand Seven Hundred Eighty Nine and Fifty Paise Only",
    );
    expect(amountInWords(0)).toBe("Rupees Zero Only");
  });

  it("formats percentages", () => {
    expect(formatPercent(1800)).toBe("18%");
    expect(formatPercent(1050)).toBe("10.5%");
  });
});

describe("dates", () => {
  it("computes today in IST, not UTC", () => {
    // 20:00 UTC on 24 Oct is 01:30 IST on 25 Oct.
    expect(todayISO(new Date("2026-10-24T20:00:00Z"))).toBe("2026-10-25");
    expect(todayISO(new Date("2026-10-24T18:00:00Z"))).toBe("2026-10-24");
  });

  it("does calendar arithmetic", () => {
    expect(addDays("2026-10-25", 45)).toBe("2026-12-09");
    expect(diffDays("2026-10-25", "2026-10-13")).toBe(12);
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
  });

  it("knows the financial year", () => {
    expect(fyOf("2026-04-01")).toBe("2026-27");
    expect(fyOf("2027-03-31")).toBe("2026-27");
    expect(fyOf("2026-03-31")).toBe("2025-26");
    expect(fyOf("2099-12-01")).toBe("2099-00");
    expect(fyRange("2026-27")).toEqual({ start: "2026-04-01", end: "2027-03-31" });
    expect(fyMonths("2026-27")[0]).toBe("2026-04");
    expect(fyMonths("2026-27")[11]).toBe("2027-03");
    expect(fyQuarter("2026-10-25")).toBe(3);
    expect(fyQuarter("2027-02-01")).toBe(4);
    expect(isValidFY("2026-27")).toBe(true);
    expect(isValidFY("2026-28")).toBe(false);
  });

  it("validates ISO days", () => {
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("2026-13-01")).toBe(false);
  });

  it("formats days without timezone drift", () => {
    expect(formatDay("2026-10-12")).toBe("12 Oct 2026");
    expect(formatDay(new Date("2026-10-12T00:00:00Z"))).toBe("12 Oct 2026");
  });
});

describe("invoice numbers", () => {
  it("are short, sequential and GST-safe", () => {
    expect(formatInvoiceNumber("inv", "2026-27", 1)).toBe("INV/26-27/001");
    expect(formatInvoiceNumber("ABCDE", "2026-27", 1234)).toBe("ABCDE/26-27/1234");
    expect(formatInvoiceNumber("ABCDE", "2026-27", 1234).length).toBeLessThanOrEqual(16);
    expect(isValidInvoiceNumber("ABCDE/26-27/1234")).toBe(true);
    expect(normalizePrefix("a b/c!")).toBe("ABC");
    expect(normalizePrefix("")).toBe("INV");
  });
});

describe("gst identifiers", () => {
  it("validates GSTIN checksums", () => {
    expect(isValidGSTIN("27AAPFU0939F1ZV")).toBe(true);
    expect(isValidGSTIN("27AAPFU0939F1ZX")).toBe(false);
    expect(isValidGSTIN("29AAGCB7383J1Z4")).toBe(true);
    expect(isValidGSTIN("nonsense")).toBe(false);
  });
  it("validates PAN and IFSC", () => {
    expect(isValidPAN("ABCDE1234F")).toBe(true);
    expect(isValidPAN("ABCD1234F")).toBe(false);
    expect(isValidIFSC("HDFC0001234")).toBe(true);
    expect(isValidIFSC("HDFC1001234")).toBe(false);
  });
  it("picks the supply type from places of supply", () => {
    expect(supplyTypeFor(false, "27", "29")).toBe("NONE");
    expect(supplyTypeFor(true, "27", "27")).toBe("INTRA");
    expect(supplyTypeFor(true, "27", "29")).toBe("INTER");
    expect(supplyTypeFor(true, "27", "96")).toBe("EXPORT");
    expect(supplyTypeFor(true, "27", null)).toBe("INTRA");
  });
});

describe("msme interest", () => {
  it("is zero until the due date passes", () => {
    expect(msmeInterest(10000000, "2026-10-25", "2026-10-25", 550)).toBe(0);
  });
  it("compounds monthly at 3x the bank rate", () => {
    // ₹1,00,000, 30 days late, 16.5% p.a. → one month at 1.375%.
    expect(msmeInterest(10000000, "2026-09-25", "2026-10-25", 550)).toBe(137500);
    // 60 days: (1.01375^2 - 1) × ₹1,00,000 = ₹2,768.91
    expect(msmeInterest(10000000, "2026-08-26", "2026-10-25", 550)).toBe(276891);
  });
});
