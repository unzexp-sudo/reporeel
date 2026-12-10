import Link from "next/link";
import { getCurrentUser } from "@/server/auth/session";
import { listFavorites, savedFiltersSchema } from "@/server/services/favorites";
import { RepoTile } from "@/components/list/repo-tile";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { SavedFilters } from "./saved-filters";
import { CreateListButton } from "./create-list-button";
import { GuestSaved } from "./guest-saved";

export const dynamic = "force-dynamic";

export const metadata = { title: "Saved", robots: { index: false, follow: false } };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
function many(value: string | string[] | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value : [value];
}

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;

  if (!user) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8">
        <h1 className="mb-6 text-2xl font-semibold text-ink">Saved</h1>
        <GuestSaved />
      </div>
    );
  }

  const parsed = savedFiltersSchema.safeParse({
    category: first(params.category),
    difficulty: many(params.difficulty),
    cost: many(params.cost),
    gpu: first(params.gpu),
    q: first(params.q),
    sort: first(params.sort),
  });
  const filters = parsed.success
    ? parsed.data
    : { gpu: "any" as const, sort: "recent" as const, category: undefined, difficulty: undefined, cost: undefined, q: undefined };

  const result = await listFavorites({
    userId: user.id,
    filters,
    cursor: first(params.cursor),
    limit: 60,
  });
  const repoIds = result.items.map((repo) => repo.id);
  const hasQuery = Boolean(filters.q);

  function nextHref(): string {
    if (!result.nextCursor) return "/saved";
    const next = new URLSearchParams();
    if (filters.q) next.set("q", filters.q);
    if (filters.sort && filters.sort !== "recent") next.set("sort", filters.sort);
    next.set("cursor", result.nextCursor);
    const query = next.toString();
    return query ? `/saved?${query}` : "/saved";
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Saved</h1>
          <p className="text-sm text-muted">
            {result.items.length} saved {result.items.length === 1 ? "tool" : "tools"}
          </p>
        </div>
        <CreateListButton repoIds={repoIds} />
      </div>

      <div className="mb-6">
        <SavedFilters />
      </div>

      {result.items.length === 0 ? (
        <EmptyState
          emoji="🔖"
          title={hasQuery ? "No matches" : "Nothing saved yet"}
          description={
            hasQuery
              ? "Try a different search."
              : "Save tools as you browse and they'll show up here."
          }
          action={
            !hasQuery ? (
              <Button asChild variant="outline">
                <Link href="/explore">Explore tools</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {result.items.map((repo) => (
              <RepoTile key={repo.id} repo={repo} />
            ))}
          </div>
          {result.nextCursor ? (
            <div className="mt-8 flex justify-center">
              <Button asChild variant="outline">
                <Link href={nextHref()}>Load more</Link>
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
