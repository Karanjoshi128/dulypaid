import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { UserError } from "@/lib/auth";

const API = "https://api.razorpay.com/v1";

export interface RzpSubscription {
  id: string;
  plan_id: string;
  status: "created" | "authenticated" | "active" | "pending" | "halted" | "cancelled" | "completed" | "expired" | "paused";
  current_start: number | null;
  current_end: number | null;
  short_url?: string;
  notes?: Record<string, string>;
}

async function rzp<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new UserError("Paid plans aren't open yet. Everything is free during early access.");
  const res = await fetch(`${API}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) {
    console.error("[razorpay]", path, res.status, data.error);
    throw new UserError(`Payment provider error: ${data.error?.description ?? res.statusText}`);
  }
  return data;
}

export function planIdFor(interval: "monthly" | "yearly"): string {
  const id = interval === "yearly" ? process.env.RAZORPAY_PLAN_YEARLY : process.env.RAZORPAY_PLAN_MONTHLY;
  if (!id) throw new UserError(`The ${interval} plan isn't set up yet.`);
  return id;
}

export function createSubscription(planId: string, interval: "monthly" | "yearly", notes: Record<string, string>) {
  return rzp<RzpSubscription>("/subscriptions", {
    method: "POST",
    body: {
      plan_id: planId,
      // Razorpay needs a finite cycle count: ten years of renewals.
      total_count: interval === "yearly" ? 10 : 120,
      quantity: 1,
      customer_notify: 1,
      notes,
    },
  });
}

export function fetchSubscription(id: string) {
  return rzp<RzpSubscription>(`/subscriptions/${encodeURIComponent(id)}`);
}

export function cancelSubscription(id: string, atCycleEnd = true) {
  return rzp<RzpSubscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: { cancel_at_cycle_end: atCycleEnd ? 1 : 0 },
  });
}

function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Checkout handler signature: HMAC-SHA256(payment_id + "|" + subscription_id, key_secret). */
export function verifyCheckoutSignature(paymentId: string, subscriptionId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(`${paymentId}|${subscriptionId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhook signature: HMAC-SHA256 of the raw body with the webhook secret. */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Workspace fields that mirror a Razorpay subscription. */
export function subscriptionFields(sub: RzpSubscription) {
  const live = sub.status === "active" || sub.status === "authenticated" || sub.status === "pending";
  return {
    razorpaySubscriptionId: sub.id,
    razorpayPlanId: sub.plan_id,
    subscriptionStatus: sub.status,
    // Access runs to the end of the paid period, even after a cancel.
    ...(sub.current_end ? { currentPeriodEnd: new Date(sub.current_end * 1000) } : {}),
    ...(live || sub.status === "halted" || sub.status === "cancelled" || sub.status === "completed" ? { plan: "PRO" as const } : {}),
    cancelAtPeriodEnd: sub.status === "cancelled" || sub.status === "completed",
  };
}
