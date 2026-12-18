"use server";

import { generateText, Output } from "ai";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { UserError } from "@/lib/auth";
import { features } from "@/lib/env";
import { isISODate, todayISO } from "@/lib/dates";
import { rupeesToPaise, MAX_PAISE } from "@/lib/money";
import { DELIVERABLE_TYPES, PLATFORMS } from "@/lib/labels";
import { assertFeature } from "@/lib/server/plan";

const MODEL = process.env.AI_MODEL || "google/gemini-3.5-flash-lite";

const briefSchema = z.object({
  brandName: z.string().nullable().describe("The brand being promoted (not the agency)."),
  campaignName: z.string().nullable().describe("Short campaign name, e.g. 'Diwali gifting reel'."),
  feeRupees: z
    .number()
    .nullable()
    .describe("Total fee offered to the creator in Indian rupees, excluding GST. Null if not stated."),
  isBarter: z.boolean().nullable().describe("True if the creator is paid in products instead of money."),
  platforms: z.array(z.enum(PLATFORMS)),
  deliverables: z.array(
    z.object({
      type: z.enum(DELIVERABLE_TYPES),
      platform: z.enum(PLATFORMS),
      quantity: z.number().int().min(1).max(99),
      title: z.string().nullable(),
      draftDueOn: z.string().nullable().describe("YYYY-MM-DD"),
      goLiveOn: z.string().nullable().describe("YYYY-MM-DD"),
    }),
  ),
  paymentTermsDays: z.number().int().nullable().describe("Days to pay, e.g. 45."),
  goLiveOn: z.string().nullable().describe("Overall go-live date, YYYY-MM-DD."),
  exclusivityUntil: z.string().nullable().describe("YYYY-MM-DD"),
  usageRightsUntil: z.string().nullable().describe("YYYY-MM-DD"),
  contactName: z.string().nullable(),
  contactEmail: z.string().nullable(),
  notes: z
    .string()
    .nullable()
    .describe("Content guidelines, hashtags, do's and don'ts, in 1-4 short lines. No pleasantries."),
});

export interface ParsedBrief {
  brandName: string | null;
  campaignName: string | null;
  feePaise: number | null;
  isBarter: boolean | null;
  platforms: string[];
  deliverables: {
    type: string;
    platform: string;
    quantity: number;
    title: string | null;
    draftDueOn: string | null;
    goLiveOn: string | null;
  }[];
  paymentTermsDays: number | null;
  goLiveOn: string | null;
  exclusivityUntil: string | null;
  usageRightsUntil: string | null;
  contact: { name: string | null; email: string | null };
  notes: string | null;
}

const date = (v: string | null) => (v && isISODate(v) ? v : null);

/** Reads a brand's brief or email and returns the deal fields it states. */
export async function parseBrief(text: string) {
  return runAction("write", async (ctx): Promise<ParsedBrief> => {
    if (!features.ai()) throw new UserError("Brief import isn't available yet. Fill in the deal by hand for now.");
    assertFeature(ctx.workspace, "aiImport");
    const brief = text.trim();
    if (brief.length < 40) throw new UserError("Paste the whole email or brief: there isn't enough here to read.");
    if (brief.length > 20_000) throw new UserError("That's very long. Paste just the brief (under 20,000 characters).");

    const { output } = await generateText({
      model: MODEL,
      output: Output.object({ schema: briefSchema }),
      system:
        "You extract brand-deal terms for an Indian content creator from a brand's email or brief. " +
        "Only report what the text states; use null when something isn't stated. Never invent fees or dates. " +
        "Amounts like '1L' or '1 lakh' mean 100000 rupees. Resolve relative dates against today's date. " +
        "Map content to deliverable types: Instagram Reel → REEL, Story → STORY, static post → POST, " +
        "YouTube long video → VIDEO, YouTube Short → SHORT, a sponsored segment inside a video → INTEGRATION.",
      prompt: `Today is ${todayISO()} (India).\n\nBrief:\n"""\n${brief}\n"""`,
    });

    const fee = output.feeRupees !== null && output.feeRupees >= 0 ? rupeesToPaise(output.feeRupees) : null;
    return {
      brandName: output.brandName?.slice(0, 120) ?? null,
      campaignName: output.campaignName?.slice(0, 140) ?? null,
      feePaise: fee !== null && fee <= MAX_PAISE ? fee : null,
      isBarter: output.isBarter,
      platforms: [...new Set(output.platforms)],
      deliverables: output.deliverables.slice(0, 20).map((d) => ({
        ...d,
        title: d.title?.slice(0, 120) ?? null,
        draftDueOn: date(d.draftDueOn),
        goLiveOn: date(d.goLiveOn),
      })),
      paymentTermsDays:
        output.paymentTermsDays !== null && output.paymentTermsDays >= 0 && output.paymentTermsDays <= 365
          ? output.paymentTermsDays
          : null,
      goLiveOn: date(output.goLiveOn),
      exclusivityUntil: date(output.exclusivityUntil),
      usageRightsUntil: date(output.usageRightsUntil),
      contact: { name: output.contactName, email: output.contactEmail },
      notes: output.notes?.slice(0, 2000) ?? null,
    };
  });
}
