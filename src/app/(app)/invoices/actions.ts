"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { actorName, UserError } from "@/lib/auth";
import { addDays, dateToISO, diffDays, fyOf, isoToDate, todayISO } from "@/lib/dates";
import { invoiceTotals } from "@/lib/finance";
import { gstinState, supplyTypeFor, OUTSIDE_INDIA } from "@/lib/gst";
import { formatINR, MAX_PAISE } from "@/lib/money";
import { bps, id, isoDate, optGstin, optIfsc, optIsoDate, optPan, optText, optUpi, paise, reqText, stateCode } from "@/lib/validation";
import { logActivity } from "@/lib/server/deal-ops";
import { touchReminders } from "@/lib/server/notifications";
import { assertCanIssueInvoice, assertFeature } from "@/lib/server/plan";
import {
  ensureEditable,
  issueInTx,
  issueProblems,
  loadInvoiceDoc,
  withCounterRetry,
} from "@/lib/server/invoices";
import { invoiceFileName, renderInvoicePdf } from "@/lib/server/invoice-pdf";
import { sendEmail } from "@/lib/server/email";
import { invoiceEmail, nudgeEmail } from "@/lib/server/email-templates";
import { ensureShareToken, shareUrl } from "@/lib/server/invoice-share";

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
    const t = invoiceTotals(taxable, v.gstBps, supply, v.tdsBps);
    if (t.total > MAX_PAISE) throw new UserError("Invoices above ₹2 crore (including GST) aren't supported yet.");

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
        // Guarded on DRAFT, so an invoice issued in another tab is never rewritten.
        const edited = await tx.invoice.updateMany({ where: { id: v.id, workspaceId: ws.id, status: "DRAFT" }, data });
        if (edited.count !== 1) {
          throw new UserError("This invoice was issued or removed in the meantime. Refresh to see it.");
        }
        await tx.invoiceItem.deleteMany({ where: { invoiceId: v.id } });
        await tx.invoiceItem.createMany({ data: items.map((it) => ({ ...it, invoiceId: v.id! })) });
        invoiceId = v.id;
      } else {
        invoiceId = (await tx.invoice.create({ data: { ...data, workspaceId: ws.id, items: { create: items } } })).id;
      }
      let number: string | null = null;
      if (v.issue) {
        number = await issueInTx(tx, ws, invoiceId, data.issueOn, brand);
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
      // The FY follows the issue date; a stale draft is dated today, and its
      // due date moves by the same number of days so the terms still hold.
      const today = todayISO();
      const stale = dateToISO(inv.issueOn) < addDays(today, -30);
      const issueOn = stale ? isoToDate(today) : inv.issueOn;
      if (stale) {
        const shift = diffDays(today, dateToISO(inv.issueOn));
        await tx.invoice.updateMany({
          where: { id: inv.id, status: "DRAFT" },
          data: { issueOn, fy: fyOf(today), dueOn: inv.dueOn ? isoToDate(addDays(dateToISO(inv.dueOn), shift)) : null },
        });
      }
      const n = await issueInTx(tx, ws, inv.id, issueOn, inv.brand);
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
    const link = shareUrl(await ensureShareToken(inv.id));
    const mail = invoiceEmail({
      sellerName: doc.seller.legalName || doc.seller.name,
      number: doc.number,
      total: doc.total,
      dueOn: doc.dueOn,
      message: v.message,
      link,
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

// ------------------------------------------------- invoice details (inline)

const detailsInput = z.object({
  legalName: reqText(160, "Legal name"),
  pan: optPan,
  addressLine1: reqText(160, "Address"),
  city: optText(80),
  pincode: z
    .string()
    .nullish()
    .transform((v) => (v ? v.trim() : null))
    .refine((v) => v === null || /^\d{6}$/.test(v), "PIN codes have 6 digits"),
  stateCode: stateCode.refine((v) => v !== null, "Pick your state"),
  /** Sent only when GST-registered. */
  gstin: optGstin.optional(),
  /** Sent only when no bank or UPI details are saved yet. */
  bank: z
    .object({
      bankAccountName: optText(120),
      bankAccountNumber: z
        .string()
        .nullish()
        .transform((v) => (v ? v.replace(/\s/g, "") : null))
        .refine((v) => v === null || /^\d{9,18}$/.test(v), "Account numbers have 9-18 digits"),
      bankIfsc: optIfsc,
      upiId: optUpi,
    })
    .optional(),
});

export type InvoiceDetailsInput = z.input<typeof detailsInput>;

/** The business details an invoice needs, saved from the invoice form so nobody has to leave it. */
export async function saveInvoiceDetails(raw: InvoiceDetailsInput) {
  return runAction("settings", async (ctx) => {
    const v = detailsInput.parse(raw);
    const ws = ctx.workspace;
    const gstin = ws.gstRegistered ? (v.gstin ?? ws.gstin) : null;
    if (ws.gstRegistered && !gstin) throw new UserError("Add your GSTIN, or switch off GST registration in Settings, Business.");
    if (gstin && gstinState(gstin) !== v.stateCode) throw new UserError("Your GSTIN's first two digits don't match the state you picked.");
    if (v.bank && v.bank.bankAccountNumber && !v.bank.bankIfsc) throw new UserError("Add the IFSC with the account number.");
    await prisma.workspace.update({
      where: { id: ws.id },
      data: {
        legalName: v.legalName,
        ...(v.pan ? { pan: v.pan } : {}),
        addressLine1: v.addressLine1,
        city: v.city,
        pincode: v.pincode,
        stateCode: v.stateCode,
        ...(ws.gstRegistered ? { gstin } : {}),
        ...(v.bank ?? {}),
      },
    });
    await touchReminders(ws.id);
    revalidatePath("/settings", "layout");
    revalidatePath("/invoices", "layout");
    return null;
  });
}
