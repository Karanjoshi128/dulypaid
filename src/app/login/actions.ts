"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEV_EMAIL_COOKIE } from "@/lib/auth";
import { devAuthEnabled } from "@/lib/env";
import type { ActionResult } from "@/lib/action-result";

/** Local development only: sign in as any email without Supabase. */
export async function devSignIn(email: string, next: string): Promise<ActionResult | void> {
  if (!devAuthEnabled()) return { ok: false, error: "Dev sign-in is disabled." };
  const parsed = z.email().safeParse(email.trim().toLowerCase());
  if (!parsed.success) return { ok: false, error: "Enter a valid email." };
  (await cookies()).set(DEV_EMAIL_COOKIE, parsed.data, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}
