import { describe, expect, it } from "vitest";
import { computeReminders, digestSummary, type ReminderInput } from "@/lib/reminders";
import { dealPayStatus, invoicePayStatus } from "@/lib/status";
import { deadlinesBetween, deadlinesForFY, tdsVisibleFrom, type TaxSettings } from "@/lib/tax-calendar";

const TODAY = "2026-10-24";

function base(): ReminderInput {
  return {
    today: TODAY,
    leadDays: 5,
    msme: { enabled: false, bankRateBps: 550 },
    invoices: [],
    deals: [],
    deliverables: [],
    payments: [],
    deadlines: [],
  };
}

describe("payment status", () => {
  it("classifies invoices by due date and settlement", () => {
    const s = (settled: number, dueOn: string | null) =>
      invoicePayStatus({ total: 9440000, settled, dueOn }, TODAY, 5);
    expect(s(9440000, "2026-10-01")).toBe("PAID");
    expect(s(9439950, "2026-10-01")).toBe("PAID"); // within ₹1
    expect(s(0, "2026-10-12")).toBe("OVERDUE");
    expect(s(0, "2026-10-29")).toBe("DUE_SOON");
    expect(s(0, "2026-10-30")).toBe("AWAITING");
    expect(s(4000000, "2026-11-30")).toBe("PARTIAL");
    expect(s(4000000, "2026-10-01")).toBe("OVERDUE");
    expect(s(0, null)).toBe("AWAITING");
  });

  it("rolls up to the deal's most urgent state", () => {
    expect(dealPayStatus([])).toBe("NOT_INVOICED");
    expect(dealPayStatus(["PAID", "PAID"])).toBe("PAID");
    expect(dealPayStatus(["PAID", "AWAITING"])).toBe("AWAITING");
    expect(dealPayStatus(["DUE_SOON", "OVERDUE"])).toBe("OVERDUE");
    expect(dealPayStatus(["PARTIAL", "PAID"])).toBe("PARTIAL");
  });
});

describe("computeReminders", () => {
  it("raises the reel's payment reminders: 5 days before due and overdue after", () => {
    const input = base();
    input.invoices = [
      { id: "a", number: "INV/26-27/001", dealId: "d1", brandName: "Glowkind", dueOn: "2026-10-12", total: 9440000, settled: 0 },
      { id: "b", number: "INV/26-27/002", dealId: "d2", brandName: "Northpeak", dueOn: "2026-10-29", total: 5900000, settled: 0 },
      { id: "c", number: "INV/26-27/003", dealId: "d3", brandName: "Kettle", dueOn: "2026-11-30", total: 5900000, settled: 0 },
      { id: "d", number: "INV/26-27/004", dealId: "d4", brandName: "Paid Co", dueOn: "2026-10-01", total: 100, settled: 100 },
    ];
    const r = computeReminders(input);
    expect(r.map((x) => x.key)).toEqual(["overdue:a", "due:b"]);
    expect(r[0].title).toBe("Payment overdue by 12 days");
    expect(r[0].detail).toContain("₹94,400 outstanding");
    expect(r[1].title).toBe("Payment due in 5 days");
  });

  it("adds MSME interest to overdue reminders when registered", () => {
    const input = base();
    input.msme.enabled = true;
    input.invoices = [
      { id: "a", number: null, dealId: null, brandName: "Glowkind", dueOn: "2026-09-24", total: 10000000, settled: 0 },
    ];
    const [r] = computeReminders(input);
    expect(r.detail).toContain("MSME interest so far ₹1,375");
  });

  it("tracks deliverables: draft due, awaiting approval, go-live", () => {
    const input = base();
    input.deliverables = [
      { id: "v1", dealId: "d1", brandName: "Zeno", label: "1 Reel + 2 Stories", status: "DRAFTING", draftDueOn: "2026-10-27", submittedOn: null, goLiveOn: null },
      { id: "v2", dealId: "d1", brandName: "Zeno", label: "1 Reel", status: "SUBMITTED", draftDueOn: null, submittedOn: "2026-10-20", goLiveOn: null },
      { id: "v3", dealId: "d1", brandName: "Zeno", label: "1 Video", status: "APPROVED", draftDueOn: null, submittedOn: null, goLiveOn: "2026-10-25" },
      { id: "v4", dealId: "d1", brandName: "Zeno", label: "Far away", status: "DRAFTING", draftDueOn: "2026-11-27", submittedOn: null, goLiveOn: null },
      { id: "v5", dealId: "d1", brandName: "Zeno", label: "Late", status: "NOT_STARTED", draftDueOn: "2026-10-20", submittedOn: null, goLiveOn: null },
    ];
    const r = computeReminders(input);
    const byKey = Object.fromEntries(r.map((x) => [x.key, x]));
    expect(byKey["draft:v1"].title).toBe("Draft submission due in 3 days");
    expect(byKey["approval:v2"].title).toBe("Awaiting brand approval");
    expect(byKey["golive:v3:2026-10-25"].title).toBe("Goes live tomorrow");
    expect(byKey["draft:v4"]).toBeUndefined();
    expect(byKey["draft:v5"].severity).toBe("CRITICAL");
  });

  it("asks for an invoice once everything is live and none exists", () => {
    const input = base();
    input.deals = [
      { id: "d1", title: "Diwali drop", brandName: "Masala Box", stage: "DELIVERED", hasLiveInvoice: false, allLiveOn: "2026-10-20", exclusivityUntil: null, usageRightsUntil: null },
      { id: "d2", title: "Just live", brandName: "Masala Box", stage: "DELIVERED", hasLiveInvoice: false, allLiveOn: "2026-10-24", exclusivityUntil: null, usageRightsUntil: null },
      { id: "d3", title: "Invoiced", brandName: "Masala Box", stage: "DELIVERED", hasLiveInvoice: true, allLiveOn: "2026-10-01", exclusivityUntil: null, usageRightsUntil: null },
    ];
    const keys = computeReminders(input).map((x) => x.key);
    expect(keys).toEqual(["invoice:d1"]);
  });

  it("flags exclusivity and usage rights 14 days out and again on the day", () => {
    const input = base();
    const deal = { title: "Diwali drop", brandName: "Masala Box", hasLiveInvoice: true, allLiveOn: null };
    input.deals = [
      { ...deal, id: "d1", stage: "CLOSED", exclusivityUntil: "2026-11-07", usageRightsUntil: "2026-10-24" },
      { ...deal, id: "d2", stage: "DELIVERED", exclusivityUntil: "2026-11-08", usageRightsUntil: "2026-10-23" },
      { ...deal, id: "d3", stage: "NEGOTIATING", exclusivityUntil: "2026-10-30", usageRightsUntil: null },
      { ...deal, id: "d4", stage: "LOST", exclusivityUntil: null, usageRightsUntil: "2026-10-30" },
    ];
    const r = computeReminders(input);
    const byKey = Object.fromEntries(r.map((x) => [x.key, x]));
    expect(Object.keys(byKey).sort()).toEqual(["exclusivity:d1:2026-11-07:soon", "usage:d1:2026-10-24:today"]);
    const soon = byKey["exclusivity:d1:2026-11-07:soon"];
    expect(soon.title).toBe("Exclusivity ends in 14 days");
    expect(soon.detail).toContain("competing brands from 8 Nov 2026");
    const today = byKey["usage:d1:2026-10-24:today"];
    expect(today.title).toBe("Usage rights end today");
    expect(today).toMatchObject({ category: "CAMPAIGN", severity: "INFO", href: "/deals/d1" });
    input.today = "2026-11-06";
    expect(computeReminders(input).find((x) => x.key.startsWith("exclusivity:d1"))!.title).toBe(
      "Exclusivity ends tomorrow",
    );
  });

  it("asks to confirm TDS only once it should be visible in Form 168", () => {
    const input = base();
    input.payments = [
      { id: "p1", dealId: "d1", brandName: "Glowkind", receivedOn: "2026-06-10", tdsDeducted: 800000, tdsStatus: "PENDING" },
      { id: "p2", dealId: "d1", brandName: "Glowkind", receivedOn: "2026-09-10", tdsDeducted: 800000, tdsStatus: "PENDING" },
      { id: "p3", dealId: "d1", brandName: "Glowkind", receivedOn: "2026-05-10", tdsDeducted: 800000, tdsStatus: "CONFIRMED" },
    ];
    const keys = computeReminders(input).map((x) => x.key);
    expect(keys).toEqual(["tds:p1"]);
  });

  it("includes tax deadlines inside their window, late ones first", () => {
    const input = base();
    input.deadlines = deadlinesForFY("2026-27", {
      gstRegistered: true,
      gstFrequency: "MONTHLY",
      stateCode: "27",
      gstStateCategory: null,
      trackAdvanceTax: true,
      presumptive: false,
      itrDueOn: "07-31",
    }).filter((d) => d.dueOn >= "2026-10-01");
    const r = computeReminders(input);
    // GSTR-1 for Sep (due 11 Oct) and GSTR-3B for Sep (due 20 Oct) are late;
    // GSTR-1 for Oct (11 Nov) is 18 days out, beyond the 10-day window.
    expect(r.map((x) => x.key)).toEqual(["tax:GSTR1:2026-09", "tax:GSTR3B:2026-09"]);
    expect(r[1].title).toBe("Late by 4 days");
    expect(r[0].severity).toBe("CRITICAL");
    expect(r[0].detail).toContain("Mark it filed once done.");
  });

  it("asks for advance tax to be marked paid, not filed", () => {
    const input = base();
    input.today = "2026-12-10";
    input.deadlines = deadlinesForFY("2026-27", {
      gstRegistered: false,
      gstFrequency: "MONTHLY",
      stateCode: "27",
      gstStateCategory: null,
      trackAdvanceTax: true,
      presumptive: false,
      itrDueOn: "07-31",
    }).filter((d) => d.dueOn >= "2026-12-01");
    const [r] = computeReminders(input);
    expect(r.key).toBe("tax:ADVANCE_TAX:2026-27-I3");
    expect(r.title).toBe("Due in 5 days");
    expect(r.detail).toContain("Mark it paid once done.");
  });

  it("summarises for the digest subject", () => {
    expect(digestSummary([{ category: "OVERDUE" }, { category: "TAX" }])).toBe("2 reminders, 1 overdue");
    expect(digestSummary([{ category: "TAX" }])).toBe("1 reminder");
  });
});

describe("tax calendar", () => {
  const monthly: TaxSettings = {
    gstRegistered: true,
    gstFrequency: "MONTHLY",
    stateCode: "27",
    gstStateCategory: null,
    trackAdvanceTax: true,
    presumptive: false,
    itrDueOn: "07-31",
  };

  it("lists monthly GST returns on the 11th and 20th", () => {
    const d = deadlinesForFY("2026-27", monthly);
    const oct1 = d.find((x) => x.kind === "GSTR1" && x.period === "2026-10")!;
    const oct3b = d.find((x) => x.kind === "GSTR3B" && x.period === "2026-10")!;
    expect(oct1.dueOn).toBe("2026-11-11");
    expect(oct3b.dueOn).toBe("2026-11-20");
    expect(d.find((x) => x.kind === "GSTR1" && x.period === "2027-03")!.dueOn).toBe("2027-04-11");
    expect(d.filter((x) => x.kind === "GSTR1")).toHaveLength(12);
  });

  it("lists QRMP returns with the state's GSTR-3B day", () => {
    const maha = deadlinesForFY("2026-27", { ...monthly, gstFrequency: "QUARTERLY" });
    expect(maha.find((x) => x.kind === "GSTR1" && x.period === "2026-27-Q2")!.dueOn).toBe("2026-10-13");
    expect(maha.find((x) => x.kind === "GSTR3B" && x.period === "2026-27-Q2")!.dueOn).toBe("2026-10-22");
    expect(maha.filter((x) => x.kind === "GST_PMT06")).toHaveLength(8);
    const delhi = deadlinesForFY("2026-27", { ...monthly, gstFrequency: "QUARTERLY", stateCode: "07" });
    expect(delhi.find((x) => x.kind === "GSTR3B" && x.period === "2026-27-Q4")!.dueOn).toBe("2027-04-24");
  });

  it("lists advance tax and ITR", () => {
    const d = deadlinesForFY("2026-27", monthly);
    expect(d.filter((x) => x.kind === "ADVANCE_TAX").map((x) => x.dueOn)).toEqual([
      "2026-06-15",
      "2026-09-15",
      "2026-12-15",
      "2027-03-15",
    ]);
    expect(d.find((x) => x.kind === "ITR")!.dueOn).toBe("2027-07-31");
    const presumptive = deadlinesForFY("2026-27", { ...monthly, presumptive: true });
    expect(presumptive.filter((x) => x.kind === "ADVANCE_TAX")).toHaveLength(1);
  });

  it("skips GST entirely when not registered", () => {
    const d = deadlinesForFY("2026-27", { ...monthly, gstRegistered: false });
    expect(d.some((x) => x.kind.startsWith("GST"))).toBe(false);
  });

  it("leaves out deadlines from before the workspace joined, but only in date windows", () => {
    const s = { ...monthly, gstRegistered: false, trackFrom: "2026-12-19" };
    expect(deadlinesBetween("2026-12-01", "2027-03-31", s).map((x) => x.dueOn)).toEqual(["2027-03-15"]);
    expect(deadlinesBetween("2026-12-01", "2027-03-31", { ...s, trackFrom: null }).map((x) => x.dueOn)).toEqual([
      "2026-12-15",
      "2027-03-15",
    ]);
    // The full-year list still has everything, for the "Before you joined" group.
    expect(deadlinesForFY("2026-27", s).filter((x) => x.kind === "ADVANCE_TAX")).toHaveLength(4);
  });

  it("knows when TDS shows up in Form 168", () => {
    expect(tdsVisibleFrom("2026-06-10")).toBe("2026-08-07");
    expect(tdsVisibleFrom("2026-09-10")).toBe("2026-11-07");
    expect(tdsVisibleFrom("2027-02-10")).toBe("2027-06-07");
  });
});
