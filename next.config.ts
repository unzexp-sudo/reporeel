import type { NextConfig } from "next";

/**
 * RepoReel next.config.
 *
 * Rendering: database-backed routes opt into `dynamic = "force-dynamic"` so
 * `next build` never needs Postgres or the full server environment (CI and
 * Railway build containers have neither). Global catalog pages keep route
 * segment `revalidate` where they do not read per-user state.
 */
const nextConfig: NextConfig = {
  // Spec section 3.1 asks for standalone output; scripts/start.mjs (and
  // Dockerfile.web) run the standalone server, because `next start` is not
  // supported in this mode. `npm run build` triggers the postbuild hook that
  // copies .next/static and public next to the standalone server.
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["sharp", "pg", "postgres", "pg-boss"],
  // Local development is served from 127.0.0.1 by Playwright and some tools.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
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
