import { after, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { isoToDate, todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

// Link-preview fetchers and crawlers aren't people clicking.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|linkedin|embedly|vkshare|pinterest|headless|lighthouse/i;

/** Tracked short link: count the click after responding, then redirect. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const link = await prisma.affiliateLink.findUnique({
    where: { slug: slug.toLowerCase() },
    select: { id: true, url: true, archivedAt: true },
  });
  if (!link || link.archivedAt) {
    return NextResponse.redirect(new URL("/", req.url), { status: 302 });
  }
  // Destinations are validated as http(s) on save; re-check before redirecting.
  let target: URL;
  try {
    target = new URL(link.url);
    if (target.protocol !== "https:" && target.protocol !== "http:") throw new Error("bad scheme");
  } catch {
    return NextResponse.redirect(new URL("/", req.url), { status: 302 });
  }

  const ua = req.headers.get("user-agent") ?? "";
  if (!BOT.test(ua)) {
    after(async () => {
      const day = isoToDate(todayISO());
      await prisma.$transaction([
        prisma.affiliateLink.update({ where: { id: link.id }, data: { clicks: { increment: 1 }, lastClickAt: new Date() } }),
        prisma.linkClickDay.upsert({
          where: { linkId_day: { linkId: link.id, day } },
          create: { linkId: link.id, day, clicks: 1 },
          update: { clicks: { increment: 1 } },
        }),
      ]);
    });
  }
  const res = NextResponse.redirect(target, { status: 307 });
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer-when-downgrade");
  return res;
}
