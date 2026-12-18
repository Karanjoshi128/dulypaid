import "server-only";
import { Prisma, type Brand, type Invoice, type Workspace } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { UserError } from "@/lib/auth";
import { dateToISO, fyOf } from "@/lib/dates";
import { formatInvoiceNumber } from "@/lib/invoice-number";
import { docKind, type BuyerSnapshot, type InvoiceDoc, type SellerSnapshot } from "@/lib/invoice-doc";
import type { SupplyType } from "@/lib/gst";
import { newShareToken } from "@/lib/server/invoice-share";

type Tx = Prisma.TransactionClient;

export function sellerSnapshot(ws: Workspace): SellerSnapshot {
  return {
    name: ws.name,
    legalName: ws.legalName,
    gstin: ws.gstRegistered ? ws.gstin : null,
    pan: ws.pan,
    addressLine1: ws.addressLine1,
    addressLine2: ws.addressLine2,
    city: ws.city,
    pincode: ws.pincode,
    stateCode: ws.stateCode,
    email: ws.businessEmail,
    phone: ws.phone,
    udyamNumber: ws.msmeRegistered ? ws.udyamNumber : null,
    msmeRegistered: ws.msmeRegistered,
    bankName: ws.bankName,
    bankAccountName: ws.bankAccountName,
    bankAccountNumber: ws.bankAccountNumber,
    bankIfsc: ws.bankIfsc,
    upiId: ws.upiId,
    signatoryName: ws.signatoryName,
  };
}

export function buyerSnapshot(b: Brand): BuyerSnapshot {
  return {
    name: b.name,
    legalName: b.legalName,
    gstin: b.gstin,
    address: b.address,
    city: b.city,
    pincode: b.pincode,
    stateCode: b.stateCode,
  };
}

/** Business details every invoice needs, independent of who it's for. */
export function sellerProblems(ws: Workspace): string[] {
  const p: string[] = [];
  if (!ws.legalName && !ws.name) p.push("Add your legal name in Settings → Business.");
  if (!ws.addressLine1 || !ws.stateCode) p.push("Add your address and state in Settings → Business.");
  if (ws.gstRegistered && !ws.gstin) p.push("Add your GSTIN in Settings → Business, or mark yourself not GST-registered.");
  return p;
}

/** What's missing before an invoice can be issued, as fixable sentences. */
export function issueProblems(ws: Workspace, brand: Brand, supply: SupplyType): string[] {
  const p = sellerProblems(ws);
  if (supply !== "NONE" && supply !== "EXPORT" && !brand.stateCode) {
    p.push(`Add ${brand.name}'s state: it decides CGST+SGST or IGST (place of supply).`);
  }
  return p;
}

/**
 * Gives a draft the next number in its FY. Numbers are gapless and never
 * reused: the counter row is incremented inside the same transaction.
 */
export async function assignNumber(tx: Tx, ws: Workspace, invoice: Pick<Invoice, "id" | "issueOn">): Promise<string> {
  const fy = fyOf(dateToISO(invoice.issueOn));
  const counter = await tx.invoiceCounter.upsert({
    where: { workspaceId_fy: { workspaceId: ws.id, fy } },
    create: { workspaceId: ws.id, fy, lastSeq: 1 },
    update: { lastSeq: { increment: 1 } },
  });
  let seq = counter.lastSeq;
  let number = formatInvoiceNumber(ws.invoicePrefix, fy, seq);
  // A number typed in by hand (or imported) may already exist: skip past it.
  while (await tx.invoice.findFirst({ where: { workspaceId: ws.id, number }, select: { id: true } })) {
    seq += 1;
    number = formatInvoiceNumber(ws.invoicePrefix, fy, seq);
  }
  if (seq !== counter.lastSeq) {
    await tx.invoiceCounter.update({ where: { workspaceId_fy: { workspaceId: ws.id, fy } }, data: { lastSeq: seq } });
  }
  await tx.invoice.update({ where: { id: invoice.id }, data: { number, seq, fy } });
  return number;
}

/**
 * Issues a draft inside a transaction. The guarded flip from DRAFT takes the
 * row lock first, so a second concurrent issue waits, then finds no draft and
 * stops before it can consume a number.
 */
export async function issueInTx(tx: Tx, ws: Workspace, invoiceId: string, issueOn: Date, brand: Brand): Promise<string> {
  const flipped = await tx.invoice.updateMany({
    where: { id: invoiceId, workspaceId: ws.id, status: "DRAFT" },
    data: { status: "ISSUED", issuedAt: new Date() },
  });
  if (flipped.count !== 1) throw new UserError("This invoice has already been issued.");
  const number = await assignNumber(tx, ws, { id: invoiceId, issueOn });
  await tx.invoice.update({
    where: { id: invoiceId },
    data: { seller: { ...sellerSnapshot(ws) }, buyer: { ...buyerSnapshot(brand) }, shareToken: newShareToken() },
  });
  return number;
}

/** Runs a transaction, retrying once if two issues race on a new counter row. */
export async function withCounterRetry<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  try {
    return await prisma.$transaction(fn);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return prisma.$transaction(fn);
    }
    throw e;
  }
}

export async function loadInvoiceDoc(workspaceId: string, id: string) {
  const inv = await prisma.invoice.findFirst({
    where: { id, workspaceId },
    include: {
      items: { orderBy: { sortOrder: "asc" } },
      brand: true,
      deal: { select: { id: true, title: true } },
      payments: { orderBy: { receivedOn: "asc" } },
      workspace: true,
    },
  });
  if (!inv) return null;
  const seller = (inv.seller as SellerSnapshot | null) ?? sellerSnapshot(inv.workspace);
  const buyer = (inv.buyer as BuyerSnapshot | null) ?? buyerSnapshot(inv.brand);
  const doc: InvoiceDoc = {
    number: inv.number,
    status: inv.status,
    kind: docKind(inv.supplyType),
    issueOn: dateToISO(inv.issueOn),
    dueOn: dateToISO(inv.dueOn),
    supplyType: inv.supplyType,
    placeOfSupply: inv.placeOfSupply,
    seller,
    buyer,
    items: inv.items.map((i) => ({
      description: i.description,
      sac: i.sac,
      quantity: i.quantity,
      rate: i.rate,
      amount: i.amount,
    })),
    taxable: inv.taxable,
    gstBps: inv.gstBps,
    cgst: inv.cgst,
    sgst: inv.sgst,
    igst: inv.igst,
    total: inv.total,
    tdsBps: inv.tdsBps,
    tdsExpected: inv.tdsExpected,
    notes: inv.notes,
    paid: Boolean(inv.paidAt),
    campaign: inv.deal?.title ?? null,
  };
  return { inv, doc };
}

export function ensureEditable(inv: Pick<Invoice, "status">) {
  if (inv.status !== "DRAFT") {
    throw new UserError("Issued invoices can't be edited. Cancel it and issue a new one if something is wrong.");
  }
}
