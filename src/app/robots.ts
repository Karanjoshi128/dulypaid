import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/c/", "/privacy", "/terms", "/refunds", "/contact"],
        disallow: ["/api/", "/l/", "/i/", "/dashboard", "/deals", "/brands", "/calendar", "/invoices", "/payments", "/tax", "/expenses", "/reports", "/affiliates", "/media-kit", "/reminders", "/settings", "/admin", "/onboarding", "/invite/", "/login"],
      },
    ],
    sitemap: `${appUrl()}/sitemap.xml`,
  };
}
