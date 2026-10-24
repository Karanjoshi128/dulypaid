import { describe, expect, it } from "vitest";
import { rupees, toCsv } from "@/lib/csv";
import { nudgeDraft } from "@/lib/nudge";
import { planState } from "@/lib/plans";

describe("csv", () => {
  it("escapes quotes, commas and newlines, with a BOM for Excel", () => {
    const out = toCsv(["a", "b"], [["x,y", 'say "hi"'], ["line\nbreak", null]]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(out).toContain('"x,y","say ""hi"""');
    expect(out).toContain('"line\nbreak",');
  });
  it("neutralises formula injection", () => {
    const out = toCsv(["v"], [["=HYPERLINK(\"x\")"], ["+91 98200"], ["-5"]]);
    expect(out).toContain(`"'=HYPERLINK(""x"")"`);
    expect(out).toContain("'+91 98200");
    expect(out).toContain("'-5");
  });
  it("formats paise as rupees", () => {
    expect(rupees(9440050)).toBe("94400.50");
    expect(rupees(null)).toBe("");
  });
});

describe("planState", () => {
  const base = { plan: "FREE" as const, compUntil: null, currentPeriodEnd: null, subscriptionStatus: null };
  const now = new Date("2026-10-25T00:00:00Z");
  it("unlocks everything until billing is configured", () => {
    expect(planState(base, false, now)).toEqual({ plan: "PRO", reason: "early_access" });
  });
  it("honours comps, subscriptions with grace, and lapses", () => {
    expect(planState({ ...base, compUntil: new Date("2026-11-01") }, true, now).reason).toBe("comp");
    expect(planState({ ...base, plan: "PRO", currentPeriodEnd: new Date("2026-10-23") }, true, now).plan).toBe("PRO");
    expect(planState({ ...base, plan: "PRO", currentPeriodEnd: new Date("2026-10-20") }, true, now)).toEqual({ plan: "FREE", reason: "lapsed" });
    expect(planState(base, true, now)).toEqual({ plan: "FREE", reason: "free" });
  });
});

describe("nudgeDraft", () => {
  const common = {
    contactName: "Riya Mehta",
    senderName: "Aanya",
    number: "AK/26-27/003",
    campaign: "Diwali glow edit",
    outstanding: 9440000,
    today: "2026-10-25",
  };
  it("is a heads-up before the due date", () => {
    const d = nudgeDraft({ ...common, dueOn: "2026-10-30", msme: { enabled: false, udyam: null, bankRateBps: 550 } });
    expect(d.subject).toContain("due 30 Oct 2026");
    expect(d.body).toContain("Hi Riya,");
    expect(d.body).not.toContain("MSME");
  });
  it("is firmer when late, with the MSME clause when registered", () => {
    const d = nudgeDraft({ ...common, dueOn: "2026-10-13", msme: { enabled: true, udyam: "UDYAM-MH-19-0123456", bankRateBps: 550 } });
    expect(d.subject).toBe("Overdue: invoice AK/26-27/003 (12 days)");
    expect(d.body).toContain("12 days ago");
    expect(d.body).toContain("16.5% a year under the MSMED Act");
  });
});
