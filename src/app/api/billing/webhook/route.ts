import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchSubscription, subscriptionFields, verifyWebhookSignature, type RzpSubscription } from "@/lib/server/razorpay";

export const dynamic = "force-dynamic";

/**
 * Razorpay webhook. Configure in the Razorpay dashboard with the events
 * subscription.activated, .charged, .pending, .halted, .cancelled, .completed
 * and .updated, and the same secret as RAZORPAY_WEBHOOK_SECRET.
 * Every event carries the full subscription, so handling is idempotent.
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }
  let event: { event?: string; payload?: { subscription?: { entity?: RzpSubscription } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
  const sub = event.payload?.subscription?.entity;
  if (!event.event?.startsWith("subscription.") || !sub?.id) {
    return NextResponse.json({ ok: true, ignored: event.event ?? "unknown" });
  }

  // Only the workspace's current subscription may change it. An event for an
  // older subscription (cancelled, then re-subscribed) is ignored. The notes
  // fallback applies only while the workspace has no subscription on record.
  let ws = await prisma.workspace.findUnique({ where: { razorpaySubscriptionId: sub.id }, select: { id: true } });
  if (!ws && sub.notes?.workspaceId) {
    const candidate = await prisma.workspace.findUnique({
      where: { id: sub.notes.workspaceId },
      select: { id: true, razorpaySubscriptionId: true },
    });
    if (candidate && !candidate.razorpaySubscriptionId) ws = { id: candidate.id };
  }
  if (!ws) {
    console.warn("[billing/webhook] ignoring event for a subscription that isn't current:", sub.id);
    return NextResponse.json({ ok: true, ignored: "not current" });
  }
  // Events can arrive late or out of order: trust Razorpay's current state.
  const fresh = await fetchSubscription(sub.id).catch(() => sub);
  await prisma.workspace.update({ where: { id: ws.id }, data: subscriptionFields(fresh) });
  return NextResponse.json({ ok: true });
}
