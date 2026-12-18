"use server";

import { revalidatePath } from "next/cache";
import { recordBrandPaid } from "@/lib/server/invoice-share";

/** Public: the brand on /i/<token> says it has paid. The token is the only credential. */
export async function markPaid(token: string, ref: string): Promise<{ ok: boolean; error?: string }> {
  if (typeof token !== "string" || !/^[\w-]{16,40}$/.test(token)) return { ok: false, error: "This link isn't valid." };
  try {
    const r = await recordBrandPaid(token, typeof ref === "string" ? ref : null);
    if (r.ok) revalidatePath(`/i/${token}`);
    return r;
  } catch (e) {
    console.error("[invoice paid claim]", e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
