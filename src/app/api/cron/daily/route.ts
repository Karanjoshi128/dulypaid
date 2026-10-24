import { NextResponse, type NextRequest } from "next/server";
import { runDailyJob } from "@/lib/server/daily-job";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Daily reminders + digests. Vercel Cron calls this with
 * `Authorization: Bearer $CRON_SECRET` (set CRON_SECRET in the project env).
 * It also keeps a free Supabase project from pausing for inactivity.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runDailyJob();
  return NextResponse.json({ ok: true, ...result });
}
