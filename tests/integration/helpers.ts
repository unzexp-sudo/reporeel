import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { categories, repos, repoCategories, videos } from "@/server/db/schema";

/** Short unique suffix so tests never collide with seeded fixtures. */
export function uid(): string {
  return randomUUID().replace(/-/g, "").slice(0, 12);
}

export type CatalogFixture = {
  categoryId: number;
  categorySlug: string;
  repoIds: string[];
};

/** Create an isolated category plus N published repos with a published current video. */
export async function createPublishedCatalog(count: number): Promise<CatalogFixture> {
  const suffix = uid();
  const categorySlug = "itest-" + suffix;

  const [category] = await db
    .insert(categories)
    .values({ slug: categorySlug, name: "itest " + suffix, sort: 99999 })
    .returning({ id: categories.id });

  const githubBase = 90_000_000_000 + Math.floor(Math.random() * 8_000_000_000);
  const repoIds: string[] = [];

  for (let index = 0; index < count; index += 1) {
    const name = "repo-" + index;
    const stars = 1000 + index;
    const trending = 100 + index * 0.5;

    const [repo] = await db
      .insert(repos)
      .values({
        githubId: githubBase + index,
        owner: "itest" + suffix,
        name,
        title: "Test " + name,
        tagline: "a test repo",
        status: "published",
        stars,
        saveCount: index,
        starsDelta7d: index * 10,
        starsDelta30d: index * 20,
        trendingScore: String(trending),
        publishedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index % 60)),
      })
      .returning({ id: repos.id });

    await db.insert(videos).values({
      repoId: repo.id,
      version: 1,
      status: "published",
      isCurrent: true,
    });

    await db.insert(repoCategories).values({
      repoId: repo.id,
      categoryId: category.id,
      isPrimary: true,
    });

    repoIds.push(repo.id);
  }

  return { categoryId: category.id, categorySlug, repoIds };
}

/** Remove the fixture category and repos (cascades videos/repo_categories). */
export async function cleanupCatalog(fixture: CatalogFixture): Promise<void> {
  for (const repoId of fixture.repoIds) {
    await db.delete(repos).where(eq(repos.id, repoId));
  }
  await db.delete(categories).where(eq(categories.id, fixture.categoryId));
}
