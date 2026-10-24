import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { DEV_EMAIL_COOKIE, WORKSPACE_COOKIE } from "@/lib/auth";
import { features } from "@/lib/env";

export const dynamic = "force-dynamic";

// POST only: a GET sign-out could be triggered by a prefetch or an <img>.
export async function POST(req: NextRequest) {
  if (features.supabase()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  const jar = await cookies();
  jar.delete(DEV_EMAIL_COOKIE);
  jar.delete(WORKSPACE_COOKIE);
  return NextResponse.redirect(new URL("/login", req.url), { status: 303 });
}
