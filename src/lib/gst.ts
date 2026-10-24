// GST reference data and validators.

export interface IndianState {
  code: string; // two-digit GST state code
  name: string;
  /** QRMP GSTR-3B due day: category X files by the 22nd, Y by the 24th. */
  qrmp: "X" | "Y";
}

export const STATES: IndianState[] = [
  { code: "01", name: "Jammu and Kashmir", qrmp: "Y" },
  { code: "02", name: "Himachal Pradesh", qrmp: "Y" },
  { code: "03", name: "Punjab", qrmp: "Y" },
  { code: "04", name: "Chandigarh", qrmp: "Y" },
  { code: "05", name: "Uttarakhand", qrmp: "Y" },
  { code: "06", name: "Haryana", qrmp: "Y" },
  { code: "07", name: "Delhi", qrmp: "Y" },
  { code: "08", name: "Rajasthan", qrmp: "Y" },
  { code: "09", name: "Uttar Pradesh", qrmp: "Y" },
  { code: "10", name: "Bihar", qrmp: "Y" },
  { code: "11", name: "Sikkim", qrmp: "Y" },
  { code: "12", name: "Arunachal Pradesh", qrmp: "Y" },
  { code: "13", name: "Nagaland", qrmp: "Y" },
  { code: "14", name: "Manipur", qrmp: "Y" },
  { code: "15", name: "Mizoram", qrmp: "Y" },
  { code: "16", name: "Tripura", qrmp: "Y" },
  { code: "17", name: "Meghalaya", qrmp: "Y" },
  { code: "18", name: "Assam", qrmp: "Y" },
  { code: "19", name: "West Bengal", qrmp: "Y" },
  { code: "20", name: "Jharkhand", qrmp: "Y" },
  { code: "21", name: "Odisha", qrmp: "Y" },
  { code: "22", name: "Chhattisgarh", qrmp: "X" },
  { code: "23", name: "Madhya Pradesh", qrmp: "X" },
  { code: "24", name: "Gujarat", qrmp: "X" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu", qrmp: "X" },
  { code: "27", name: "Maharashtra", qrmp: "X" },
  { code: "29", name: "Karnataka", qrmp: "X" },
  { code: "30", name: "Goa", qrmp: "X" },
  { code: "31", name: "Lakshadweep", qrmp: "X" },
  { code: "32", name: "Kerala", qrmp: "X" },
  { code: "33", name: "Tamil Nadu", qrmp: "X" },
  { code: "34", name: "Puducherry", qrmp: "X" },
  { code: "35", name: "Andaman and Nicobar Islands", qrmp: "X" },
  { code: "36", name: "Telangana", qrmp: "X" },
  { code: "37", name: "Andhra Pradesh", qrmp: "X" },
  { code: "38", name: "Ladakh", qrmp: "Y" },
  { code: "97", name: "Other Territory", qrmp: "Y" },
];

/** Place-of-supply code for a client outside India. */
export const OUTSIDE_INDIA = "96";

export function stateName(code: string | null | undefined): string | null {
  if (!code) return null;
  if (code === OUTSIDE_INDIA) return "Outside India";
  return STATES.find((s) => s.code === code)?.name ?? null;
}

export function qrmpCategory(code: string | null | undefined): "X" | "Y" {
  return STATES.find((s) => s.code === code)?.qrmp ?? "Y";
}

export type SupplyType = "INTRA" | "INTER" | "EXPORT" | "NONE";

/**
 * How GST applies to a sale. Unregistered sellers issue a bill of supply; a
 * client outside India is an export (zero-rated under LUT); otherwise the
 * place of supply decides CGST+SGST (same state) or IGST.
 * When the client's state is unknown we assume the seller's own state and the
 * UI asks for it.
 */
export function supplyTypeFor(
  sellerRegistered: boolean,
  sellerState: string | null | undefined,
  buyerState: string | null | undefined,
): SupplyType {
  if (!sellerRegistered) return "NONE";
  if (buyerState === OUTSIDE_INDIA) return "EXPORT";
  if (!buyerState || !sellerState || buyerState === sellerState) return "INTRA";
  return "INTER";
}

export const SUPPLY_LABEL: Record<SupplyType, string> = {
  INTRA: "CGST + SGST (same state)",
  INTER: "IGST (other state)",
  EXPORT: "Export under LUT (0%)",
  NONE: "No GST (not registered)",
};

// ---- Identifier validation

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function normalizeId(v: string | null | undefined): string {
  return (v ?? "").replace(/\s+/g, "").toUpperCase();
}

/** Format + mod-36 checksum, as the GST portal validates it. */
export function isValidGSTIN(raw: string | null | undefined): boolean {
  const v = normalizeId(raw);
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const product = GSTIN_CHARS.indexOf(v[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36] === v[14];
}

export function gstinState(gstin: string | null | undefined): string | null {
  const v = normalizeId(gstin);
  return /^\d{2}/.test(v) ? v.slice(0, 2) : null;
}

export function isValidPAN(raw: string | null | undefined): boolean {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalizeId(raw));
}

export function isValidIFSC(raw: string | null | undefined): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(normalizeId(raw));
}

export function isValidUdyam(raw: string | null | undefined): boolean {
  return /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(normalizeId(raw));
}

export function isValidUPI(raw: string | null | undefined): boolean {
  return /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test((raw ?? "").trim());
}
