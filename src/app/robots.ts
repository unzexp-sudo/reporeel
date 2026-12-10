import type { MetadataRoute } from "next";
import { publicConfig } from "@/lib/env";

/** robots.txt (spec §14.3): disallow /admin, /api, /saved and /settings. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api", "/saved", "/settings"],
      },
    ],
    sitemap: publicConfig.siteUrl + "/sitemap.xml",
  };
}
