// Human labels for enums. Kept in one place so tables, forms, emails and
// exports all say the same thing.

export const STAGES = [
  "INBOUND",
  "NEGOTIATING",
  "CONFIRMED",
  "IN_PRODUCTION",
  "DELIVERED",
  "CLOSED",
  "LOST",
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  INBOUND: "Inbound",
  NEGOTIATING: "Negotiating",
  CONFIRMED: "Confirmed",
  IN_PRODUCTION: "In production",
  DELIVERED: "Delivered",
  CLOSED: "Closed",
  LOST: "Lost",
};

export const STAGE_HINT: Record<Stage, string> = {
  INBOUND: "A brand reached out",
  NEGOTIATING: "Talking rates and scope",
  CONFIRMED: "Locked, not started",
  IN_PRODUCTION: "Making the content",
  DELIVERED: "Everything is live",
  CLOSED: "Paid and done",
  LOST: "Didn't happen",
};

export const PLATFORMS = [
  "INSTAGRAM",
  "YOUTUBE",
  "X",
  "LINKEDIN",
  "FACEBOOK",
  "SNAPCHAT",
  "THREADS",
  "SHARECHAT",
  "MOJ",
  "JOSH",
  "SPOTIFY",
  "BLOG",
  "OTHER",
] as const;
export type PlatformId = (typeof PLATFORMS)[number];

export const PLATFORM_LABEL: Record<PlatformId, string> = {
  INSTAGRAM: "Instagram",
  YOUTUBE: "YouTube",
  X: "X",
  LINKEDIN: "LinkedIn",
  FACEBOOK: "Facebook",
  SNAPCHAT: "Snapchat",
  THREADS: "Threads",
  SHARECHAT: "ShareChat",
  MOJ: "Moj",
  JOSH: "Josh",
  SPOTIFY: "Spotify",
  BLOG: "Blog",
  OTHER: "Other",
};

export const DELIVERABLE_TYPES = [
  "REEL",
  "STORY",
  "POST",
  "CAROUSEL",
  "VIDEO",
  "SHORT",
  "INTEGRATION",
  "LIVESTREAM",
  "TWEET",
  "BLOG",
  "UGC",
  "EVENT",
  "OTHER",
] as const;
export type DeliverableTypeId = (typeof DELIVERABLE_TYPES)[number];

export const DELIVERABLE_TYPE_LABEL: Record<DeliverableTypeId, [string, string]> = {
  REEL: ["Reel", "Reels"],
  STORY: ["Story", "Stories"],
  POST: ["Post", "Posts"],
  CAROUSEL: ["Carousel", "Carousels"],
  VIDEO: ["Video", "Videos"],
  SHORT: ["Short", "Shorts"],
  INTEGRATION: ["Integration", "Integrations"],
  LIVESTREAM: ["Livestream", "Livestreams"],
  TWEET: ["Tweet", "Tweets"],
  BLOG: ["Blog post", "Blog posts"],
  UGC: ["UGC video", "UGC videos"],
  EVENT: ["Event", "Events"],
  OTHER: ["Deliverable", "Deliverables"],
};

export function deliverableLabel(v: { type: string; quantity: number; title?: string | null }): string {
  const [one, many] = DELIVERABLE_TYPE_LABEL[v.type as DeliverableTypeId] ?? ["Deliverable", "Deliverables"];
  const base = `${v.quantity} ${v.quantity === 1 ? one : many}`;
  return v.title ? `${base} · ${v.title}` : base;
}

export const DELIVERABLE_STATUSES = [
  "NOT_STARTED",
  "DRAFTING",
  "SUBMITTED",
  "CHANGES",
  "APPROVED",
  "LIVE",
] as const;
export type DeliverableStatusId = (typeof DELIVERABLE_STATUSES)[number];

export const DELIVERABLE_STATUS_LABEL: Record<DeliverableStatusId, string> = {
  NOT_STARTED: "Not started",
  DRAFTING: "Drafting",
  SUBMITTED: "Submitted",
  CHANGES: "Changes asked",
  APPROVED: "Approved",
  LIVE: "Live",
};

export const PAYMENT_MODES = ["BANK_TRANSFER", "UPI", "CHEQUE", "CASH", "PAYPAL", "OTHER"] as const;
export const PAYMENT_MODE_LABEL: Record<(typeof PAYMENT_MODES)[number], string> = {
  BANK_TRANSFER: "Bank transfer (NEFT/RTGS/IMPS)",
  UPI: "UPI",
  CHEQUE: "Cheque",
  CASH: "Cash",
  PAYPAL: "PayPal / international",
  OTHER: "Other",
};

export const EXPENSE_CATEGORIES = [
  "EQUIPMENT",
  "SOFTWARE",
  "PRODUCTION",
  "TRAVEL",
  "TEAM",
  "MARKETING",
  "OFFICE",
  "PROFESSIONAL",
  "OTHER",
] as const;
export const EXPENSE_CATEGORY_LABEL: Record<(typeof EXPENSE_CATEGORIES)[number], string> = {
  EQUIPMENT: "Equipment",
  SOFTWARE: "Software and subscriptions",
  PRODUCTION: "Production and editing",
  TRAVEL: "Travel",
  TEAM: "Team and freelancers",
  MARKETING: "Marketing and ads",
  OFFICE: "Office and studio",
  PROFESSIONAL: "CA, legal and fees",
  OTHER: "Other",
};

export const NETWORKS = [
  "AMAZON",
  "FLIPKART",
  "MYNTRA",
  "AJIO",
  "NYKAA",
  "EARNKARO",
  "CUELINKS",
  "WISHLINK",
  "IMPACT",
  "BRAND_DIRECT",
  "OTHER",
] as const;
export const NETWORK_LABEL: Record<(typeof NETWORKS)[number], string> = {
  AMAZON: "Amazon Associates",
  FLIPKART: "Flipkart Affiliate",
  MYNTRA: "Myntra",
  AJIO: "AJIO",
  NYKAA: "Nykaa",
  EARNKARO: "EarnKaro",
  CUELINKS: "Cuelinks",
  WISHLINK: "Wishlink",
  IMPACT: "Impact",
  BRAND_DIRECT: "Brand direct",
  OTHER: "Other",
};

export const EARNING_STATUSES = ["PENDING", "APPROVED", "PAID", "REJECTED"] as const;
export const EARNING_STATUS_LABEL: Record<(typeof EARNING_STATUSES)[number], string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  PAID: "Paid",
  REJECTED: "Rejected",
};

export const TDS_STATUS_LABEL: Record<"NONE" | "PENDING" | "CONFIRMED" | "MISMATCH", string> = {
  NONE: "No TDS",
  PENDING: "Pending",
  CONFIRMED: "Confirmed in Form 168",
  MISMATCH: "Mismatch",
};
