// Shared zod building blocks for Server Action inputs.

import { z } from "zod";
import { isISODate } from "@/lib/dates";
import { isValidGSTIN, isValidIFSC, isValidPAN, isValidUdyam, isValidUPI, normalizeId, OUTSIDE_INDIA, STATES } from "@/lib/gst";
import { MAX_PAISE } from "@/lib/money";

export const RESERVED_HANDLES = new Set([
  "admin", "api", "app", "auth", "billing", "c", "dashboard", "deals", "help", "invoices", "l",
  "login", "logout", "onboarding", "pricing", "privacy", "settings", "support", "terms", "www",
  "dulypaid", "duly", "team", "root", "null", "undefined",
]);

/** Optional trimmed text: "" becomes null. */
export const optText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null));

export const reqText = (max = 200, label = "This") =>
  z.string().trim().min(1, `${label} is required`).max(max, `Keep it under ${max} characters`);

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/, "Use 3-30 lowercase letters, numbers or hyphens")
  .refine((h) => !RESERVED_HANDLES.has(h), "That handle is reserved");

/** Paise, as an integer, within the int4-safe cap. */
export const paise = z
  .number()
  .int("Amounts must be whole paise")
  .min(0, "Amount can't be negative")
  .max(MAX_PAISE, "Amounts above ₹2 crore aren't supported yet");

export const bps = (max = 10_000) => z.number().int().min(0).max(max);

export const isoDate = z.string().refine(isISODate, "Pick a valid date");
export const optIsoDate = z
  .string()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isISODate(v), "Pick a valid date");

/** Only http(s) URLs are ever stored: blocks javascript: and data: links. */
export const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .transform((v) => (v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v))
  .refine((v) => {
    try {
      const u = new URL(v);
      return (u.protocol === "https:" || u.protocol === "http:") && Boolean(u.hostname.includes("."));
    } catch {
      return false;
    }
  }, "Enter a valid web address");

export const optHttpUrl = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null))
  .pipe(z.union([z.null(), httpUrl]));

export const stateCode = z
  .string()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || v === OUTSIDE_INDIA || STATES.some((s) => s.code === v), "Pick a state");

export const optGstin = z
  .string()
  .nullish()
  .transform((v) => (v ? normalizeId(v) : null))
  .refine((v) => v === null || isValidGSTIN(v), "That GSTIN doesn't look right (check the last character)");

export const optPan = z
  .string()
  .nullish()
  .transform((v) => (v ? normalizeId(v) : null))
  .refine((v) => v === null || isValidPAN(v), "PAN looks like ABCDE1234F");

export const optIfsc = z
  .string()
  .nullish()
  .transform((v) => (v ? normalizeId(v) : null))
  .refine((v) => v === null || isValidIFSC(v), "IFSC looks like HDFC0001234");

export const optUdyam = z
  .string()
  .nullish()
  .transform((v) => (v ? normalizeId(v) : null))
  .refine((v) => v === null || isValidUdyam(v), "Udyam numbers look like UDYAM-MH-00-0000000");

export const optUpi = z
  .string()
  .nullish()
  .transform((v) => (v ? v.trim() : null))
  .refine((v) => v === null || isValidUPI(v), "UPI IDs look like name@bank");

export const optEmail = z
  .string()
  .trim()
  .toLowerCase()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email");

export const id = z.string().min(1).max(64);

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
}
