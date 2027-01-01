import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { STATIC_SECURITY_HEADERS } from "./src/lib/security/headers";

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Never ship source maps to the browser.
  productionBrowserSourceMaps: false,
  // Turns off the image optimiser, which this app doesn't use and which has had security bugs.
  images: { unoptimized: true },
  experimental: { serverActions: { bodySizeLimit: "4kb" } },
  async headers() {
    // For "next dev". In production worker.ts sets these, plus the CSP with its per-request nonce.
    return [{ source: "/:path*", headers: STATIC_SECURITY_HEADERS }];
  },
};
export default config;

// Gives "next dev" a local copy of the database and rate limits.
if (process.env.NODE_ENV === "development") void initOpenNextCloudflareForDev();
