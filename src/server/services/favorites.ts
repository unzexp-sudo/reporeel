import { z } from "zod";
import { and, desc, eq, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db";
import { favorites, repos, videos } from "@/server/db/schema";
import { getRepoCardById } from "@/server/services/repos";
import { decodeCursor, encodeCursor, normalizeLimit } from "@/lib/cursor";
import type { RepoCard } from "@/lib/validators/repo";
import { paginated, type Paginated } from "@/lib/validators/common";
import { COST, DIFFICULTY, SITE_LIMITS } from "@/lib/constants";
import { notFound } from "@/server/api/errors";

/**
 * Favorites (spec sections 5, 6, 9). Ownership is enforced here: a user may
 * only read/write their own favorites. The repo save_count counter is updated
 * in the same transaction as the insert/delete.
 */

const multiEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.enum(values), z.array(z.enum(values))])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      const list = Array.isArray(value) ? value : [value];
      return list.length > 0 ? list : undefined;
    });

export const savedFiltersSchema = z.object({
  category: z.string().max(80).optional(),
  difficulty: multiEnum(DIFFICULTY),
  cost: multiEnum(COST),
  gpu: z.enum(["any", "no_gpu"]).default("any"),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(["recent", "stars", "trending", "saves"]).default("recent"),
});
export type SavedFilters = z.infer<typeof savedFiltersSchema>;

type SortSpec = {
  orderBy: SQL<unknown>;
  cursorCol: SQL<unknown>;
  cast: "timestamp" | "number";
};

function sortSpec(sort: SavedFilters["sort"]): SortSpec {
  switch (sort) {
    case "stars":
      return { orderBy: sql`${repos.stars}`, cursorCol: sql`${repos.stars}`, cast: "number" };
    case "trending":
      return { orderBy: sql`${repos.trendingScore}`, cursorCol: sql`${repos.trendingScore}`, cast: "number" };
    case "saves":
      return { orderBy: sql`${repos.saveCount}`, cursorCol: sql`${repos.saveCount}`, cast: "number" };
    case "recent":
    default:
      return { orderBy: sql`${favorites.createdAt}`, cursorCol: sql`${favorites.createdAt}`, cast: "timestamp" };
  }
}

export async function listFavorites(opts: {
  userId: string;
  filters: SavedFilters;
  cursor?: string;
  limit?: number | string;
}): Promise<Paginated<RepoCard>> {
  const limit = normalizeLimit(opts.limit);
  const spec = sortSpec(opts.filters.sort);

  const conditions: SQL[] = [
    eq(favorites.userId, opts.userId),
    eq(repos.status, "published"),
    eq(videos.status, "published"),
  ];

  if (opts.filters.category) {
    conditions.push(
      sql`exists (
        select 1 from repo_categories rc join categories c on c.id = rc.category_id
        where rc.repo_id = ${repos.id} and c.slug = ${opts.filters.category}
      )`,
    );
  }
  if (opts.filters.difficulty && opts.filters.difficulty.length > 0) {
    conditions.push(inArray(repos.difficulty, opts.filters.difficulty as (typeof DIFFICULTY)[number][]));
  }
  if (opts.filters.cost && opts.filters.cost.length > 0) {
    conditions.push(inArray(repos.cost, opts.filters.cost as (typeof COST)[number][]));
  }
  if (opts.filters.gpu === "no_gpu") {
    conditions.push(eq(repos.needsGpu, false));
  }
  const term = opts.filters.q?.trim();
  if (term) {
    const like = `%${term.replace(/[%_]/g, "")}%`;
    conditions.push(
      sql`(${repos.title} ilike ${like} or (${repos.owner} || '/' || ${repos.name}) ilike ${like} or ${repos.tagline} ilike ${like})`,
    );
  }

  const cursor = decodeCursor(opts.cursor);
  if (cursor && cursor.sortValue !== null) {
    const value = spec.cast === "timestamp" ? new Date(String(cursor.sortValue)) : Number(cursor.sortValue);
    const comparison = or(
      lt(spec.cursorCol, value),
      and(eq(spec.cursorCol, value), lt(repos.id, cursor.id)),
    );
    if (comparison) conditions.push(comparison);
  }

  const rows = await db
    .select({
      repoId: favorites.repoId,
      createdAt: favorites.createdAt,
      sortValue: spec.cursorCol,
    })
    .from(favorites)
    .innerJoin(repos, eq(repos.id, favorites.repoId))
    .innerJoin(videos, and(eq(videos.repoId, repos.id), eq(videos.isCurrent, true)))
    .where(and(...conditions))
    .orderBy(desc(spec.orderBy), desc(repos.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  const cards = (await Promise.all(page.map((row) => getRepoCardById(row.repoId, opts.userId)))).filter(
    (card): card is RepoCard => card !== null,
  );

  const last = page[page.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeCursor({
          sortValue:
            spec.cast === "timestamp"
              ? new Date(last.sortValue as string | Date).toISOString()
              : Number(last.sortValue),
          id: last.repoId,
        })
      : null;

  return paginated(cards, nextCursor);
}

export async function isFavorite(userId: string, repoId: string): Promise<boolean> {
  const rows = await db
    .select({ repoId: favorites.repoId })
    .from(favorites)
    .where(and(eq(favorites.userId, userId), eq(favorites.repoId, repoId)))
    .limit(1);
  return rows.length > 0;
}

/** Add a favorite (idempotent) and bump save_count in the same transaction. */
export async function addFavorite(userId: string, repoId: string): Promise<{ saved: boolean }> {
  const repo = await db.select({ id: repos.id }).from(repos).where(eq(repos.id, repoId)).limit(1);
  if (repo.length === 0) throw notFound("That repo does not exist.");

  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ repoId: favorites.repoId })
      .from(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.repoId, repoId)))
      .limit(1);
    if (existing.length > 0) return;
    await tx.insert(favorites).values({ userId, repoId });
    await tx
      .update(repos)
      .set({ saveCount: sql`${repos.saveCount} + 1` })
      .where(eq(repos.id, repoId));
  });

  return { saved: true };
}

/** Remove a favorite (idempotent) and decrement save_count. */
export async function removeFavorite(userId: string, repoId: string): Promise<{ saved: boolean }> {
  await db.transaction(async (tx) => {
    const removed = await tx
      .delete(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.repoId, repoId)))
      .returning({ repoId: favorites.repoId });
    if (removed.length > 0) {
      await tx
        .update(repos)
        .set({ saveCount: sql`greatest(0, ${repos.saveCount} - 1)` })
        .where(eq(repos.id, repoId));
    }
  });
  return { saved: false };
}

/**
 * Merge guest favorites after sign-in (spec section 6). Accepts up to 200 ids
 * and bumps save_count only for the repos that were not already saved.
 */
export async function mergeGuestFavorites(
  userId: string,
  repoIds: string[],
): Promise<{ added: number }> {
  const unique = [...new Set(repoIds)].slice(0, SITE_LIMITS.favoritesMergeMax);
  if (unique.length === 0) return { added: 0 };

  const existing = await db
    .select({ repoId: favorites.repoId })
    .from(favorites)
    .where(and(eq(favorites.userId, userId), inArray(favorites.repoId, unique)));
  const existingSet = new Set(existing.map((row) => row.repoId));
  const toAdd = unique.filter((id) => !existingSet.has(id));

  if (toAdd.length === 0) return { added: 0 };

  await db.transaction(async (tx) => {
    await tx
      .insert(favorites)
      .values(toAdd.map((repoId) => ({ userId, repoId })))
      .onConflictDoNothing();
    for (const repoId of toAdd) {
      await tx
        .update(repos)
        .set({ saveCount: sql`${repos.saveCount} + 1` })
        .where(eq(repos.id, repoId));
    }
  });

  return { added: toAdd.length };
}

/** All favorite repo ids (used by "Create a list from these"). */
export async function listFavoriteIds(userId: string): Promise<string[]> {
  const rows = await db
    .select({ repoId: favorites.repoId })
    .from(favorites)
    .innerJoin(repos, eq(repos.id, favorites.repoId))
    .where(and(eq(favorites.userId, userId), eq(repos.status, "published")))
    .orderBy(desc(favorites.createdAt));
  return rows.map((row) => row.repoId);
}
