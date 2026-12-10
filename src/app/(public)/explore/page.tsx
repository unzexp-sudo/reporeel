import type { Metadata } from "next";
import { listRepos, getTaxonomy } from "@/server/services/repos";
import { getCurrentUser } from "@/server/auth/session";
import { exploreFilterSchema } from "@/lib/validators/repo";
import { ExploreClient } from "@/components/catalog/explore-client";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Explore",
  description: "Browse every AI tool explained by RepoReel, filtered by goal, category, difficulty and more.",
  path: "/explore",
});

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const parsed = exploreFilterSchema.safeParse(sp);
  const filters = parsed.success ? parsed.data : exploreFilterSchema.parse({});
  const userId = (await getCurrentUser())?.id ?? null;

  const [page, taxonomy] = await Promise.all([
    listRepos({ ...filters, userId, limit: 24 }),
    getTaxonomy(),
  ]);

  const filterKey = JSON.stringify(filters);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6">
      <h1 className="mb-4 text-2xl font-semibold text-ink">Explore tools</h1>
      <ExploreClient
        key={filterKey}
        initialItems={page.items}
        initialNextCursor={page.nextCursor}
        filters={filters}
        taxonomy={{
          categories: taxonomy.categories.map((category) => ({
            slug: category.slug,
            name: category.name,
          })),
          goals: taxonomy.goals.map((goal) => ({
            slug: goal.slug,
            name: goal.name,
            emoji: goal.emoji,
          })),
        }}
      />
    </div>
  );
}
