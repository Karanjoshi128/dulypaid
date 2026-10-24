// Plans, limits and prices. Change prices here; Razorpay plan ids come from env.

import type { Workspace } from "@prisma/client";

export type PlanId = "FREE" | "PRO";

export interface Limits {
  activeDeals: number;
  invoicesPerMonth: number;
  members: number;
  affiliateLinks: number;
  emailDigest: boolean;
  emailToBrands: boolean;
  aiImport: boolean;
  attachments: boolean;
}

const UNLIMITED = Number.POSITIVE_INFINITY;

export const LIMITS: Record<PlanId, Limits> = {
  FREE: {
    activeDeals: 10,
    invoicesPerMonth: 3,
    members: 1,
    affiliateLinks: 5,
    emailDigest: false,
    emailToBrands: false,
    aiImport: false,
    attachments: false,
  },
  PRO: {
    activeDeals: UNLIMITED,
    invoicesPerMonth: UNLIMITED,
    members: UNLIMITED,
    affiliateLinks: UNLIMITED,
    emailDigest: true,
    emailToBrands: true,
    aiImport: true,
    attachments: true,
  },
};

/** Prices in paise. */
export const PRICES = {
  monthly: 29_900,
  yearly: 2_99_900,
};

export type PlanState =
  | { plan: "PRO"; reason: "early_access" | "comp" | "subscription" }
  | { plan: "FREE"; reason: "free" | "lapsed" };

/** Grace after a missed renewal before Pro switches off. */
const GRACE_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * The plan a workspace actually gets. Until billing is configured every
 * workspace is in early access with everything on.
 */
export function planState(
  ws: Pick<Workspace, "plan" | "compUntil" | "currentPeriodEnd" | "subscriptionStatus">,
  billingConfigured: boolean,
  now: Date = new Date(),
): PlanState {
  if (!billingConfigured) return { plan: "PRO", reason: "early_access" };
  if (ws.compUntil && ws.compUntil > now) return { plan: "PRO", reason: "comp" };
  if (ws.plan === "PRO") {
    const end = ws.currentPeriodEnd?.getTime();
    if (end === undefined || end + GRACE_MS > now.getTime()) {
      return { plan: "PRO", reason: "subscription" };
    }
    return { plan: "FREE", reason: "lapsed" };
  }
  return { plan: "FREE", reason: "free" };
}

export function limitsFor(state: PlanState): Limits {
  return LIMITS[state.plan];
}
