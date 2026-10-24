"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { actorName, UserError } from "@/lib/auth";
import { addDays, fyOf, isoToDate, todayISO } from "@/lib/dates";
import { invoiceTotals } from "@/lib/finance";
import { supplyTypeFor, OUTSIDE_INDIA } from "@/lib/gst";
import { formatINR } from "@/lib/money";
import { bps, id, isoDate, optIsoDate, optText, paise, stateCode } from "@/lib/validation";
import { logActivity } from "@/lib/server/deal-ops";
import { touchReminders } from "@/lib/server/notifications";
import { assertCanIssueInvoice, assertFeature } from "@/lib/server/plan";
import {
  assignNumber,
  buyerSnapshot,
  ensureEditable,
  issueProblems,
  loadInvoiceDoc,
  sellerSnapshot,
  withCounterRetry,
} from "@/lib/server/invoices";
import { invoiceFileName, renderInvoicePdf } from "@/lib/server/invoice-pdf";
import { sendEmail } from "@/lib/server/email";
import { invoiceEmail, nudgeEmail } from "@/lib/server/email-templates";

const itemInput = z.object({
  description: z.string().trim().min(1, "Describe each line").max(500),
  sac: optText(10),
  quantity: z.number().int().min(1).max(9999),
  rate: paise,
});

const invoiceInput = z.object({
  id: id.optional(),
  dealId: id.nullish(),
  brandId: id,
  /** Fills in the bill-to party's state when it was missing (place of supply). */
  brandStateCode: stateCode.optional(),
  issueOn: isoDate,
  dueOn: optIsoDate,
  supplyType: z.enum(["AUTO", "INTRA", "INTER", "EXPORT", "NONE"]),
  gstBps: bps(4000),
  tdsBps: bps(3000),
  items: z.array(itemInput).min(1, "Add at least one line").max(30),
  notes: optText(2000),
  issue: z.boolean(),
});

export type InvoiceInput = z.input<typeof invoiceInput>;

export async function saveInvoice(raw: InvoiceInput) {
  return runAction("write", async (ctx) => {
    const v = invoiceInput.parse(raw);
    const ws = ctx.workspace;
    let brand = await prisma.brand.findFirst({ where: { id: v.brandId, workspaceId: ws.id } });
    if (!brand) throw new UserError("Pick who the invoice is for.");
    if (v.brandStateCode && !brand.stateCode) {
      brand = await prisma.brand.update({ where: { id: brand.id }, data: { stateCode: v.brandStateCode } });
    }
    if (v.dealId) {
      const ok = await prisma.deal.findFirst({ where: { id: v.dealId, workspaceId: ws.id }, select: { id: true } });
      if (!ok) throw new UserError("That deal no longer exists.");
    }
    if (v.dueOn && v.dueOn < v.issueOn) throw new UserError("The due date can't be before the invoice date.");

    const supply =
      v.supplyType === "AUTO" ? supplyTypeFor(ws.gstRegistered, ws.stateCode, brand.stateCode) : v.supplyType;
    if (supply !== "NONE" && !ws.gstRegistered) {
      throw new UserError("You're not GST-registered, so you can't charge GST. Change it in Settings → Business.");
    }
    const items = v.items.map((it, i) => ({ ...it, amount: it.rate * it.quantity, sortOrder: i }));
    const taxable = items.reduce((s, it) => s + it.amount, 0);
    if (taxable <= 0) throw new UserError("The invoice total must be more than zero.");
    if (taxable > 2_000_000_000) throw new UserError("Invoices above ₹2 crore aren't supported yet.");
    const t = invoiceTotals(taxable, v.gstBps, supply, v.tdsBps);

    if (v.issue) {
      const problems = issueProblems(ws, brand, supply);
      if (problems.length) throw new UserError(problems.join(" "));
      await assertCanIssueInvoice(ws);
    }

    const data = {
      dealId: v.dealId ?? null,
      brandId: brand.id,
      issueOn: isoToDate(v.issueOn),
      dueOn: v.dueOn ? isoToDate(v.dueOn) : null,
      fy: fyOf(v.issueOn),
      supplyType: supply,
      placeOfSupply: supply === "EXPORT" ? OUTSIDE_INDIA : supply === "NONE" ? null : brand.stateCode ?? ws.stateCode,
      taxable,
      gstBps: supply === "INTRA" || supply === "INTER" ? v.gstBps : 0,
      cgst: t.cgst,
      sgst: t.sgst,
      igst: t.igst,
      total: t.total,
      tdsBps: v.tdsBps,
      tdsExpected: t.tdsExpected,
      notes: v.notes,
    };

    const result = await withCounterRetry(async (tx) => {
      let invoiceId: string;
      if (v.id) {
        const prev = await tx.invoice.findFirst({ where: { id: v.id, workspaceId: ws.id } });
        if (!prev) throw new UserError("That invoice no longer exists.");
        ensureEditable(prev);
        await tx.invoiceItem.deleteMany({ where: { invoiceId: v.id } });
        await tx.invoice.update({ where: { id: v.id }, data: { ...data, items: { create: items } } });
        invoiceId = v.id;
      } else {
        invoiceId = (await tx.invoice.create({ data: { ...data, workspaceId: ws.id, items: { create: items } } })).id;
      }
      let number: string | null = null;
      if (v.issue) {
        number = await assignNumber(tx, ws, { id: invoiceId, issueOn: data.issueOn });
        await tx.invoice.update({
          where: { id: invoiceId },
          data: { status: "ISSUED", seller: { ...sellerSnapshot(ws) }, buyer: { ...buyerSnapshot(brand) } },
        });
        if (data.dealId) {
          await logActivity(tx, {
            workspaceId: ws.id,
            dealId: data.dealId,
            actor: actorName(ctx),
            type: "invoice",
            message: `Issued invoice ${number} for ${formatINR(t.total, { paise: true })}`,
          });
        }
      }
      return { id: invoiceId, number };
    });

    await touchReminders(ws.id);
    revalidatePath("/invoices");
    revalidatePath(`/invoices/${result.id}`);
    if (data.dealId) revalidatePath(`/deals/${data.dealId}`);
    return result;
  });
}

export async function issueDraft(invoiceId: string) {
  return runAction("write", async (ctx) => {
    const ws = ctx.workspace;
    const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, workspaceId: ws.id }, include: { brand: true } });
    if (!inv) throw new UserError("That invoice no longer exists.");
    ensureEditable(inv);
    const problems = issueProblems(ws, inv.brand, inv.supplyType);
    if (problems.length) throw new UserError(problems.join(" "));
    await assertCanIssueInvoice(ws);
    const number = await withCounterRetry(async (tx) => {
      // The FY follows the issue date; issuing a stale draft dates it today.
      const issueOn = inv.issueOn < isoToDate(addDays(todayISO(), -30)) ? isoToDate(todayISO()) : inv.issueOn;
      if (issueOn !== inv.issueOn) await tx.invoice.update({ where: { id: inv.id }, data: { issueOn } });
      const n = await assignNumber(tx, ws, { id: inv.id, issueOn });
      await tx.invoice.update({
        where: { id: inv.id },
        data: { status: "ISSUED", seller: { ...sellerSnapshot(ws) }, buyer: { ...buyerSnapshot(inv.brand) } },
      });
      if (inv.dealId) {
        await logActivity(tx, {
          workspaceId: ws.id,
          dealId: inv.dealId,
          actor: actorName(ctx),
          type: "invoice",
          message: `Issued invoice ${n} for ${formatINR(inv.total, { paise: true })}`,
        });
      }
      return n;
    });
    await touchReminders(ws.id);
    revalidatePath("/invoices");
    revalidatePath(`/invoices/${invoiceId}`);
    if (inv.dealId) revalidatePath(`/deals/${inv.dealId}`);
    return { number };
  });
}

export async function markSent(invoiceId: string) {
  return runAction("write", async (ctx) => {
    const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, workspaceId: ctx.workspaceId } });
    if (!inv) throw new UserError("That invoice no longer exists.");
    if (inv.status !== "ISSUED" && inv.status !== "SENT") throw new UserError("Issue the invoice first.");
    await prisma.invoice.update({ where: { id: invoiceId }, data: { status: "SENT", sentAt: inv.sentAt ?? new Date() } });
    revalidatePath(`/invoices/${invoiceId}`);
    revalidatePath("/invoices");
    return null;
  });
}

export async function cancelInvoice(invoiceId: string, reason: string) {
  return runAction("write", async (ctx) => {
    const inv = await prisma.invoice.findFirst({
      where: { id: invoiceId, workspaceId: ctx.workspaceId },
      include: { _count: { select: { payments: true } } },
    });
    if (!inv) throw new UserError("That invoice no longer exists.");
    if (inv.status === "DRAFT") throw new UserError("Drafts can simply be deleted.");
    if (inv.status === "CANCELLED") return null;
    if (inv._count.payments > 0) throw new UserError("Remove the payments recorded against it first.");
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { id: invoiceId },
        data: { status: "CANCELLED", cancelledAt: new Date(), notes: [inv.notes, reason ? `Cancelled: ${reason}` : "Cancelled"].filter(Boolean).join("\n") },
      });
      if (inv.dealId) {
        await logActivity(tx, {
          workspaceId: ctx.workspaceId,
          dealId: inv.dealId,
          actor: actorName(ctx),
          type: "invoice",
          message: `Cancelled invoice ${inv.number}${reason ? `: ${reason}` : ""}`,
        });
      }
    });
    await touchReminders(ctx.workspaceId);
    revalidatePath("/invoices");
    revalidatePath(`/invoices/${invoiceId}`);
    if (inv.dealId) revalidatePath(`/deals/${inv.dealId}`);
    return null;
  });
}

export async function deleteDraft(invoiceId: string) {
  return runAction("write", async (ctx) => {
    const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, workspaceId: ctx.workspaceId } });
    if (!inv) throw new UserError("That invoice no longer exists.");
    if (inv.status !== "DRAFT") throw new UserError("Only drafts can be deleted. Cancel an issued invoice instead.");
    await prisma.invoice.delete({ where: { id: invoiceId } });
    revalidatePath("/invoices");
    if (inv.dealId) revalidatePath(`/deals/${inv.dealId}`);
    return null;
  });
}

const emailSchema = z.object({
  to: z.array(z.email("Enter valid email addresses")).min(1, "Add a recipient").max(5),
  cc: z.array(z.email()).max(5),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(5000),
});

export async function emailInvoice(invoiceId: string, raw: z.input<typeof emailSchema>) {
  return runAction("write", async (ctx) => {
    assertFeature(ctx.workspace, "emailToBrands");
    const v = emailSchema.parse(raw);
    const loaded = await loadInvoiceDoc(ctx.workspaceId, invoiceId);
    if (!loaded) throw new UserError("That invoice no longer exists.");
    const { inv, doc } = loaded;
    if (!doc.number || inv.status === "CANCELLED" || inv.status === "DRAFT") throw new UserError("Issue the invoice before sending it.");
    const pdf = await renderInvoicePdf(doc);
    const mail = invoiceEmail({
      sellerName: doc.seller.legalName || doc.seller.name,
      number: doc.number,
      total: doc.total,
      dueOn: doc.dueOn,
      message: v.message,
    });
    const replyTo = ctx.workspace.businessEmail || ctx.email;
    await sendEmail({
      to: v.to,
      cc: [...new Set([...v.cc, replyTo])],
      replyTo,
      subject: v.subject,
      html: mail.html,
      text: mail.text,
      attachments: [{ filename: invoiceFileName(doc), content: pdf }],
      idempotencyKey: `invoice-${inv.id}-${Date.now().toString().slice(0, -4)}`,
    });
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { id: inv.id },
        data: { status: "SENT", sentAt: new Date(), sentTo: v.to.join(", ") },
      });
      if (inv.dealId) {
        await logActivity(tx, {
          workspaceId: ctx.workspaceId,
          dealId: inv.dealId,
          actor: actorName(ctx),
          type: "invoice",
          message: `Emailed invoice ${doc.number} to ${v.to.join(", ")}`,
        });
      }
    });
    revalidatePath(`/invoices/${invoiceId}`);
    return null;
  });
}

const nudgeSchema = z.object({
  to: z.array(z.email("Enter valid email addresses")).min(1, "Add a recipient").max(5),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(5000),
});

export async function sendNudge(invoiceId: string, raw: z.input<typeof nudgeSchema>) {
  return runAction("write", async (ctx) => {
    assertFeature(ctx.workspace, "emailToBrands");
    const v = nudgeSchema.parse(raw);
    const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, workspaceId: ctx.workspaceId } });
    if (!inv || !inv.number) throw new UserError("That invoice no longer exists.");
    const sellerName = ctx.workspace.legalName || ctx.workspace.name;
    const replyTo = ctx.workspace.businessEmail || ctx.email;
    const mail = nudgeEmail({ sellerName, message: v.message });
    await sendEmail({ to: v.to, cc: [replyTo], replyTo, subject: v.subject, html: mail.html, text: mail.text });
    if (inv.dealId) {
      await logActivity(prisma, {
        workspaceId: ctx.workspaceId,
        dealId: inv.dealId,
        actor: actorName(ctx),
        type: "nudge",
        message: `Sent a payment reminder for ${inv.number} to ${v.to.join(", ")}`,
      });
    }
    revalidatePath(`/invoices/${invoiceId}`);
    return null;
  });
}
