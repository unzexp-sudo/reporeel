import type { MetadataRoute } from "next";
import { getSitemapData } from "@/server/services/repos";
import { publicConfig } from "@/lib/env";
import { kvGetJson, kvSetJson } from "@/server/redis";
import { brand } from "@/config/brand";

/**
 * sitemap.xml (spec §14.3): published repos (with a video sitemap using
 * player_loc = the embed URL, no expiring content_loc), taxonomy and
 * collections. Cached for 1 hour so the database is not hit on every crawl.
 *
 * Generated per request: the database is not reachable from `next build` in CI
 * or on Railway, and the Redis cache below already keeps crawler traffic cheap.
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicConfig.siteUrl;

  const cached = await kvGetJson<Awaited<ReturnType<typeof getSitemapData>>>("sitemap");
  const data = cached ?? (await getSitemapData());
  if (!cached) await kvSetJson("sitemap", data, 60 * 60);

  return [
    { url: base, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: base + "/explore", changeFrequency: "daily", priority: 0.9 },
    { url: base + "/feed", changeFrequency: "daily", priority: 0.7 },
    { url: base + "/collections", changeFrequency: "weekly", priority: 0.7 },
    ...data.categories.map((category) => ({
      url: base + "/category/" + category.slug,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...data.goals.map((goal) => ({
      url: base + "/goal/" + goal.slug,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...data.collections.map((collection) => ({
      url: base + "/collections/" + collection.slug,
      lastModified: collection.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...data.repos.map((repo) => ({
      url: base + "/" + repo.owner + "/" + repo.name,
      lastModified: repo.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
      videos: [
        {
          title: repo.title ?? repo.owner + "/" + repo.name,
          thumbnail_loc: base + "/api/og/repo/" + repo.owner + "/" + repo.name,
          description: repo.tagline ?? repo.summary ?? brand.description,
          player_loc: base + "/embed/" + repo.owner + "/" + repo.name,
          publication_date: repo.publishedAt ? new Date(repo.publishedAt).toISOString() : undefined,
        },
      ],
    })),
  ];
}
