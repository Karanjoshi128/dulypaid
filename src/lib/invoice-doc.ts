// The shape of an invoice as a document: seller and buyer snapshots frozen at
// issue time, plus helpers shared by the HTML preview, the PDF and emails.

import type { SupplyType } from "@/lib/gst";
import { stateName } from "@/lib/gst";

export interface SellerSnapshot {
  name: string;
  legalName: string | null;
  gstin: string | null;
  pan: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  pincode: string | null;
  stateCode: string | null;
  email: string | null;
  phone: string | null;
  udyamNumber: string | null;
  msmeRegistered: boolean;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  upiId: string | null;
  signatoryName: string | null;
}

export interface BuyerSnapshot {
  name: string;
  legalName: string | null;
  gstin: string | null;
  address: string | null;
  city: string | null;
  pincode: string | null;
  stateCode: string | null;
}

export interface InvoiceDoc {
  number: string | null;
  status: string;
  kind: "TAX_INVOICE" | "EXPORT" | "BILL";
  issueOn: string;
  dueOn: string | null;
  supplyType: SupplyType;
  placeOfSupply: string | null;
  seller: SellerSnapshot;
  buyer: BuyerSnapshot;
  items: { description: string; sac: string | null; quantity: number; rate: number; amount: number }[];
  taxable: number;
  gstBps: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  tdsBps: number;
  tdsExpected: number;
  notes: string | null;
  paid: boolean;
  campaign: string | null;
}

export function docKind(supply: SupplyType): InvoiceDoc["kind"] {
  if (supply === "EXPORT") return "EXPORT";
  if (supply === "NONE") return "BILL";
  return "TAX_INVOICE";
}

export function docTitle(kind: InvoiceDoc["kind"]): string {
  if (kind === "EXPORT") return "Tax Invoice";
  if (kind === "BILL") return "Invoice";
  return "Tax Invoice";
}

export function placeOfSupplyLabel(code: string | null): string {
  if (!code) return "-";
  if (code === "96") return "96 - Outside India";
  const name = stateName(code);
  return name ? `${code} - ${name}` : code;
}

export function addressLines(s: { addressLine1?: string | null; addressLine2?: string | null; address?: string | null; city?: string | null; pincode?: string | null; stateCode?: string | null }): string[] {
  const out: string[] = [];
  if (s.addressLine1) out.push(s.addressLine1);
  if (s.addressLine2) out.push(s.addressLine2);
  if (s.address) out.push(...s.address.split(/\n+/).map((l) => l.trim()).filter(Boolean));
  const cityLine = [s.city, s.pincode].filter(Boolean).join(" ");
  const state = s.stateCode && s.stateCode !== "96" ? stateName(s.stateCode) : null;
  const tail = [cityLine, state].filter(Boolean).join(", ");
  if (tail) out.push(tail);
  return out;
}

export const LUT_DECLARATION =
  "Supply meant for export under Letter of Undertaking (LUT) without payment of integrated tax.";
