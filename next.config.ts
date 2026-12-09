import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/valuation/*": [
      "./docs/valuation-*.md",
      "./data/valuation/source-manifest.json",
      "./public/properties/gbawe-capital-valuation-2024/*.jpeg",
    ],
  },
  outputFileTracingExcludes: {
    "/api/valuation/*": ["./data/valuation/private/**/*"],
  },
  redirects() {
    return [{
      source: "/property/adenta-villa-ernestdoyi",
      destination: "/property/adenta-ssnit-villa-mainstay",
      permanent: true,
    }];
  },
  experimental: {
    // Avoid restoring stale task metadata that can panic the dev server.
    turbopackFileSystemCacheForDev: false,
  },
  turbopack: {
    // Keep root detection within this project when parent folders have lockfiles.
    root: process.cwd(),
  },
  images: {
    // Every image is now served from public/, so no remote host needs to be
    // allowed. Keeping this empty is the point: the optimiser can only reach
    // assets in this deployment, which removes a third party from the render
    // path and with it the rate-limit failures that produced blank listings.
    remotePatterns: [],
    // Next 16 defaults this to [75] and clamps any unlisted `quality` prop
    // to the nearest allowed value — without this, a gallery's quality={90}
    // silently becomes 75 sitewide.
    qualities: [75, 90, 100],
  },
};

export default nextConfig;
