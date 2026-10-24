import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=(), payment=(self \"https://checkout.razorpay.com\")",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The invoice PDF reads its fonts from disk at runtime; ship them with the
  // functions that render PDFs (the download route and the email action).
  outputFileTracingIncludes: {
    "/api/invoices/**": ["./src/assets/fonts/**/*"],
    "/invoices/**": ["./src/assets/fonts/**/*"],
    "/api/cron/**": ["./src/assets/fonts/**/*"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
