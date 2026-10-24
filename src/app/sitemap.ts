import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { appUrl } from "@/lib/brand";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const fixed: MetadataRoute.Sitemap = ["", "/privacy", "/terms", "/refunds", "/contact"].map((p) => ({
    url: `${base}${p}`,
    changeFrequency: p ? "yearly" : "weekly",
    priority: p ? 0.3 : 1,
  }));
  let kits: MetadataRoute.Sitemap = [];
  try {
    const ws = await prisma.workspace.findMany({
      where: { publicEnabled: true },
      select: { handle: true, updatedAt: true },
      take: 5000,
    });
    kits = ws.map((w) => ({ url: `${base}/c/${w.handle}`, lastModified: w.updatedAt, changeFrequency: "weekly", priority: 0.6 }));
  } catch {
    // The sitemap must never fail because the database is briefly unavailable.
  }
  return [...fixed, ...kits];
}
