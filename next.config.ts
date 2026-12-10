import type { NextConfig } from "next";

/**
 * RepoReel next.config.
 *
 * Note: the app intentionally uses the classic ISR model (route segment
 * `revalidate`, fetch caching) rather than Cache Components, because the build
 * specification (section 5) is written against `revalidate` semantics and a
 * large part of the app is prerendered per-route. See docs/DECISIONS.md.
 */
const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["sharp", "pg", "postgres", "pg-boss"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // All media is served from presigned S3 URLs; Next image optimisation is disabled.
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/embed/:path*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
    ];
  },
};

export default nextConfig;
