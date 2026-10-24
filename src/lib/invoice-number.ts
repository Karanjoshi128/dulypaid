// GST invoice numbers: unique and consecutive within a financial year, at most
// 16 characters, using only letters, digits, "-" and "/" (CGST Rule 46).

import { fyShort } from "@/lib/dates";

export const PREFIX_RE = /^[A-Z0-9-]{1,5}$/;

export function normalizePrefix(raw: string | null | undefined): string {
  const p = (raw ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 5);
  return p || "INV";
}

/** "INV/26-27/001". Pads to 3 digits; grows to 4 after 999. */
export function formatInvoiceNumber(prefix: string, fy: string, seq: number): string {
  const n = String(seq).padStart(3, "0");
  return `${normalizePrefix(prefix)}/${fyShort(fy)}/${n}`;
}

export function isValidInvoiceNumber(n: string): boolean {
  return n.length <= 16 && /^[A-Za-z0-9/-]+$/.test(n);
}
