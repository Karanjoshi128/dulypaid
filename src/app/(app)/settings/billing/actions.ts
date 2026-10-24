"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { UserError } from "@/lib/auth";
import { features } from "@/lib/env";
import { APP_NAME } from "@/lib/brand";
import {
  cancelSubscription,
  createSubscription,
  fetchSubscription,
  planIdFor,
  subscriptionFields,
  verifyCheckoutSignature,
} from "@/lib/server/razorpay";
import { getPlan } from "@/lib/server/plan";

export async function startCheckout(interval: "monthly" | "yearly") {
  return runAction("admin", async (ctx) => {
    if (!features.billing()) throw new UserError("Billing isn't configured yet.");
    const i = z.enum(["monthly", "yearly"]).parse(interval);
    const ws = ctx.workspace;
    const state = getPlan(ws);
    if (state.plan === "PRO" && state.reason === "subscription" && ws.subscriptionStatus === "active" && !ws.cancelAtPeriodEnd) {
      throw new UserError("You're already on Pro.");
    }
    const sub = await createSubscription(planIdFor(i), i, { workspaceId: ws.id, handle: ws.handle });
    await prisma.workspace.update({
      where: { id: ws.id },
      data: { razorpaySubscriptionId: sub.id, razorpayPlanId: sub.plan_id, subscriptionStatus: sub.status },
    });
    return {
      keyId: process.env.RAZORPAY_KEY_ID!,
      subscriptionId: sub.id,
      name: APP_NAME,
      description: `${APP_NAME} Pro · ${i === "yearly" ? "yearly" : "monthly"}`,
      prefill: { email: ctx.email, name: ctx.user.name ?? ws.name },
    };
  });
}

const confirmInput = z.object({
  razorpay_payment_id: z.string().min(5).max(64),
  razorpay_subscription_id: z.string().min(5).max(64),
  razorpay_signature: z.string().min(10).max(256),
});

/** Called by the checkout handler. The webhook confirms it again independently. */
export async function confirmCheckout(raw: z.input<typeof confirmInput>) {
  return runAction("admin", async (ctx) => {
    const v = confirmInput.parse(raw);
    if (v.razorpay_subscription_id !== ctx.workspace.razorpaySubscriptionId) {
      throw new UserError("That payment doesn't match this workspace's checkout.");
    }
    if (!verifyCheckoutSignature(v.razorpay_payment_id, v.razorpay_subscription_id, v.razorpay_signature)) {
      throw new UserError("We couldn't verify that payment. If you were charged, it will sync within a few minutes.");
    }
    const sub = await fetchSubscription(v.razorpay_subscription_id);
    await prisma.workspace.update({ where: { id: ctx.workspaceId }, data: { ...subscriptionFields(sub), plan: "PRO" } });
    revalidatePath("/", "layout");
    return null;
  });
}

export async function cancelPlan() {
  return runAction("admin", async (ctx) => {
    const id = ctx.workspace.razorpaySubscriptionId;
    if (!id) throw new UserError("There's no subscription to cancel.");
    const sub = await cancelSubscription(id, true);
    await prisma.workspace.update({
      where: { id: ctx.workspaceId },
      data: { ...subscriptionFields(sub), cancelAtPeriodEnd: true },
    });
    revalidatePath("/settings/billing");
    return null;
  });
}
