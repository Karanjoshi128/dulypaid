// The brand-facing invoice page (/i/<token>): share tokens, view tracking and
// the "I've paid" claim. Brands never sign in; the token is the key.

import "server-only";
import { randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { appUrl } from "@/lib/brand";
import { formatINR } from "@/lib/money";
import { touchReminders } from "@/lib/server/notifications";

/** 128 random bits, URL-safe. */
export function newShareToken(): string {
  return randomBytes(16).toString("base64url");
}

export function shareUrl(token: string): string {
  return `${appUrl()}/i/${token}`;
}

/** Gives an issued invoice a share token if it has none yet (invoices issued before links existed). */
export async function ensureShareToken(invoiceId: string): Promise<string> {
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId }, select: { shareToken: true } });
  if (inv?.shareToken) return inv.shareToken;
  const token = newShareToken();
  const updated = await prisma.invoice.updateMany({
    where: { id: invoiceId, shareToken: null },
    data: { shareToken: token },
  });
  if (updated.count === 1) return token;
  // Another request set it first.
  const again = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId }, select: { shareToken: true } });
  return again.shareToken!;
}

/** What the brand pays now: outstanding, less any TDS they are still expected to deduct. */
export function payableNow(inv: { total: number; settled: number; tdsExpected: number }, tdsSoFar: number): number {
  const outstanding = Math.max(0, inv.total - inv.settled);
  const tdsLeft = Math.max(0, Math.min(inv.tdsExpected - tdsSoFar, outstanding));
  return outstanding - tdsLeft;
}

/** upi://pay link (NPCI deep-link spec). Amount in rupees with two decimals. */
export function upiUri(opts: { upiId: string; payee: string; amountPaise: number; note: string }): string {
  const q = new URLSearchParams({
    pa: opts.upiId,
    pn: opts.payee.slice(0, 50),
    am: (opts.amountPaise / 100).toFixed(2),
    cu: "INR",
    tn: opts.note.slice(0, 80),
  });
  return `upi://pay?${q.toString().replace(/\+/g, "%20")}`;
}

export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#25170e", light: "#00000000" } });
}

/** True when whoever is looking is a member of the workspace (their views don't count). */
/** Pass the viewer's email read during render: `after()` callbacks can't read cookies. */
export async function viewerIsMember(workspaceId: string, email: string | null): Promise<boolean> {
  if (!email) return false;
  const m = await prisma.membership.findFirst({ where: { workspaceId, user: { email } }, select: { id: true } });
  return Boolean(m);
}

/** Counts a brand view. The first one leaves a notification in the creator's bell. */
export async function recordView(inv: { id: string; workspaceId: string; number: string | null; brandName: string; firstViewedAt: Date | null }) {
  const now = new Date();
  await prisma.invoice.update({
    where: { id: inv.id },
    data: { viewCount: { increment: 1 }, lastViewedAt: now, ...(inv.firstViewedAt ? {} : { firstViewedAt: now }) },
  });
  if (!inv.firstViewedAt) {
    await prisma.notification.upsert({
      where: { workspaceId_key: { workspaceId: inv.workspaceId, key: `opened:${inv.id}` } },
      create: {
        workspaceId: inv.workspaceId,
        key: `opened:${inv.id}`,
        category: "PAYMENT",
        kind: "invoice_opened",
        severity: "INFO",
        subject: inv.brandName,
        title: `opened invoice ${inv.number ?? ""}`.trim(),
        detail: "They've seen it. The payment clock is running.",
        href: `/invoices/${inv.id}`,
      },
      update: {},
    });
  }
}

/** The brand says it has paid. Stored as a claim; the creator records the real payment. */
export async function recordBrandPaid(token: string, ref: string | null): Promise<{ ok: boolean; error?: string }> {
  const inv = await prisma.invoice.findUnique({
    where: { shareToken: token },
    select: { id: true, workspaceId: true, number: true, status: true, paidAt: true, total: true, brand: { select: { name: true } } },
  });
  if (!inv || (inv.status !== "ISSUED" && inv.status !== "SENT")) return { ok: false, error: "This invoice isn't open for payment." };
  if (inv.paidAt) return { ok: true };
  const clean = ref?.replace(/[^\w\- /.#]/g, "").trim().slice(0, 60) || null;
  await prisma.invoice.update({ where: { id: inv.id }, data: { brandPaidAt: new Date(), brandPaidRef: clean } });
  await prisma.notification.upsert({
    where: { workspaceId_key: { workspaceId: inv.workspaceId, key: `brandpaid:${inv.id}` } },
    create: {
      workspaceId: inv.workspaceId,
      key: `brandpaid:${inv.id}`,
      category: "PAYMENT",
      kind: "brand_says_paid",
      severity: "WARN",
      subject: inv.brand.name,
      title: `says invoice ${inv.number ?? ""} is paid`.trim(),
      detail: `${clean ? `Reference ${clean}. ` : ""}Check your bank, then record the payment.`,
      href: `/invoices/${inv.id}`,
    },
    update: {
      detail: `${clean ? `Reference ${clean}. ` : ""}Check your bank, then record the payment.`,
      resolvedAt: null,
      readAt: null,
    },
  });
  await touchReminders(inv.workspaceId).catch(() => {});
  return { ok: true };
}

export function shareMessage(opts: { number: string; campaign: string | null; total: number; url: string; dueOn: string | null; dueLabel: string | null }): string {
  return `Invoice ${opts.number}${opts.campaign ? ` for ${opts.campaign}` : ""}, ${formatINR(opts.total, { paise: true })}${opts.dueLabel ? `, due ${opts.dueLabel}` : ""}. View, download or pay here: ${opts.url}`;
}
