import type { NextConfig } from "next";

/**
 * A static export: every page is HTML at build time, served by Cloudflare as static assets
 * (wrangler.jsonc). The security headers are written by scripts/headers.ts into out/_headers,
 * since an export cannot carry them.
 *
 * Next's image optimizer needs a server, so photos either go through Cloudflare Image
 * Transformations (IMAGE_TRANSFORMS=on, the production build once the zone has them switched on)
 * or are served as they are.
 */
const nextConfig: NextConfig = {
  output: "export",
  // The old WordPress URLs all end in a slash; keeping them as they were means
  // search results and old links keep working without a single redirect.
  trailingSlash: true,
  images: process.env["IMAGE_TRANSFORMS"] === "on" ? { loader: "custom", loaderFile: "./lib/image-loader.ts" } : { unoptimized: true },
};

export default nextConfig;
