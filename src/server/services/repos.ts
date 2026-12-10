import { and, asc, desc, eq, gt, gte, inArray, isNotNull, lt, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db";
import {
  categories,
  collectionItems,
  collections,
  favorites,
  goals,
  repoAlternatives,
  repoCategories,
  repoGoals,
  repos,
  videos,
} from "@/server/db/schema";
import { getVideoMediaUrls } from "@/server/media/sign";
import { encodeCursor, decodeCursor, normalizeLimit } from "@/lib/cursor";
import type { ExploreFilters } from "@/lib/validators/repo";
import type { RepoCard } from "@/lib/validators/repo";
import { DIFFICULTY, type Difficulty } from "@/lib/constants";
import type { Paginated } from "@/lib/validators/common";
import { seededShuffle } from "@/lib/utils";

/**
 * Catalog read layer. Every list endpoint returns the RepoCard shape from
 * spec section 9 and joins the primary category plus the current video keys in
 * one query (no N+1).
 */

type CardRow = {
  id: string;
  owner: string;
  name: string;
  title: string | null;
  tagline: string | null;
  difficulty: Difficulty | null;
  cost: RepoCard["cost"];
  needsGpu: boolean;
  stars: number;
  saveCount: number;
  starsDelta7d: number;
  categorySlug: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  posterKey: string | null;
  posterSmKey: string | null;
  previewKey: string | null;
  play480Key: string | null;
  isSaved: boolean | number;
  cursorTrending: string | number | null;
  cursorPublishedAt: Date | string | null;
  cursorStars: number | null;
  cursorStars7d: number | null;
  cursorStars30d: number | null;
  cursorSaves: number | null;
};

function cardColumns(userId: string | null) {
  return {
    id: repos.id,
    owner: repos.owner,
    name: repos.name,
    title: repos.title,
    tagline: repos.tagline,
    difficulty: repos.difficulty,
    cost: repos.cost,
    needsGpu: repos.needsGpu,
    stars: repos.stars,
    saveCount: repos.saveCount,
    starsDelta7d: repos.starsDelta7d,
    categorySlug: categories.slug,
    categoryName: categories.name,
    categoryColor: categories.color,
    posterKey: videos.posterKey,
    posterSmKey: videos.posterSmKey,
    previewKey: videos.previewKey,
    play480Key: videos.play480Key,
    cursorTrending: repos.trendingScore,
    cursorPublishedAt: repos.publishedAt,
    cursorStars: repos.stars,
    cursorStars7d: repos.starsDelta7d,
    cursorStars30d: repos.starsDelta30d,
    cursorSaves: repos.saveCount,
    isSaved: userId
      ? sql<boolean>`exists (select 1 from favorites f where f.repo_id = ${repos.id} and f.user_id = ${userId})`
      : sql<boolean>`false`,
  };
}

function cardJoins() {
  return {
    category: { table: categories, on: eq(categories.id, repoCategories.categoryId) },
    video: { table: videos, on: and(eq(videos.repoId, repos.id), eq(videos.isCurrent, true)) },
  };
}

async function toCard(row: CardRow): Promise<RepoCard> {
  const media = await getVideoMediaUrls({
    posterKey: row.posterKey,
    posterSmKey: row.posterSmKey,
    previewKey: row.previewKey,
    play480Key: row.play480Key,
  });
  return {
    id: row.id,
    owner: row.owner,
    name: row.name,
    title: row.title ?? `${row.owner}/${row.name}`,
    tagline: row.tagline ?? "",
    difficulty: row.difficulty,
    cost: row.cost,
    needsGpu: row.needsGpu,
    stars: row.stars,
    saveCount: row.saveCount,
    starsDelta7d: row.starsDelta7d,
    category:
      row.categorySlug && row.categoryName
        ? { slug: row.categorySlug, name: row.categoryName, color: row.categoryColor }
        : null,
    posterUrl: media.poster,
    posterSmUrl: media.posterSm,
    previewUrl: media.preview,
    play480Url: media.play480,
    isSaved: Boolean(row.isSaved),
  };
}

/** Base query returning only published repos with a published current video. */
function publishedBase(userId: string | null) {
  return db
    .select(cardColumns(userId))
    .from(repos)
    .leftJoin(repoCategories, and(eq(repoCategories.repoId, repos.id), eq(repoCategories.isPrimary, true)))
    .leftJoin(categories, eq(categories.id, repoCategories.categoryId))
    .innerJoin(videos, and(eq(videos.repoId, repos.id), eq(videos.isCurrent, true)))
    .$dynamic();
}

const PUBLISHED = eq(repos.status, "published");

export type ExploreOptions = ExploreFilters & {
  cursor?: string;
  limit?: number | string;
  userId?: string | null;
};

function filtersToConditions(options: ExploreOptions): SQL[] {
  const conditions: SQL[] = [PUBLISHED, eq(videos.status, "published")];

  if (options.category) {
    conditions.push(
      sql`exists (
        select 1 from repo_categories rc
        join categories c on c.id = rc.category_id
        where rc.repo_id = ${repos.id} and c.slug = ${options.category}
      )`,
    );
  }
  if (options.goal) {
    conditions.push(
      sql`exists (
        select 1 from repo_goals rg join goals g on g.id = rg.goal_id
        where rg.repo_id = ${repos.id} and g.slug = ${options.goal}
      )`,
    );
  }
  if (options.collection) {
    conditions.push(
      sql`exists (
        select 1 from collection_items ci join collections col on col.id = ci.collection_id
        where ci.repo_id = ${repos.id} and col.slug = ${options.collection}
      )`,
    );
  }
  if (options.difficulty && options.difficulty.length > 0) {
    conditions.push(inArray(repos.difficulty, options.difficulty as Difficulty[]));
  }
  if (options.cost && options.cost.length > 0) {
    conditions.push(inArray(repos.cost, options.cost));
  }
  if (options.platform && options.platform.length > 0) {
    conditions.push(sql`${repos.platforms} && ${sql.raw(`array[${options.platform.map((p) => `'${p}'`).join(",")}]::text[]`)}`);
  }
  if (options.gpu === "no_gpu") {
    conditions.push(eq(repos.needsGpu, false));
  }
  if (options.license === "permissive") {
    conditions.push(
      sql`${repos.licenseSpdx} is not null and ${repos.licenseSpdx} not in ('GPL-2.0','GPL-3.0','AGPL-3.0','LGPL-2.1','LGPL-3.0','CC-BY-NC-4.0')`,
    );
  }
  if (options.tab === "try") {
    conditions.push(isNotNull(repos.demoUrl));
  }
  const term = options.q?.trim();
  if (term) {
    const like = `%${term.replace(/[%_]/g, "")}%`;
    conditions.push(
      sql`(${repos.searchTsv} @@ websearch_to_tsquery('english', ${term})
        or ${repos.title} ilike ${like}
        or (${repos.owner} || '/' || ${repos.name}) ilike ${like}
        or ${repos.tagline} ilike ${like}
        or similarity(coalesce(${repos.title}, ''), ${term}) > 0.3)`,
    );
  }
  return conditions;
}

type SortKey = "trending" | "newest" | "stars" | "stars7d" | "stars30d" | "saves";

type SortSpec = {
  key: SortKey;
  column: SQL<unknown>;
  direction: "asc" | "desc";
  cast: "text" | "number" | "timestamp";
};

function sortSpec(options: ExploreOptions): SortSpec {
  const sort =
    options.sort ??
    (options.tab === "new"
      ? "newest"
      : options.tab === "top"
        ? "stars"
        : "trending");
  switch (sort) {
    case "newest":
      return { key: "newest", column: sql`${repos.publishedAt}`, direction: "desc", cast: "timestamp" };
    case "stars":
      if (options.tab === "top" && options.window === "7d") {
        return { key: "stars7d", column: sql`${repos.starsDelta7d}`, direction: "desc", cast: "number" };
      }
      if (options.tab === "top" && options.window === "30d") {
        return { key: "stars30d", column: sql`${repos.starsDelta30d}`, direction: "desc", cast: "number" };
      }
      return { key: "stars", column: sql`${repos.stars}`, direction: "desc", cast: "number" };
    case "saves":
      return { key: "saves", column: sql`${repos.saveCount}`, direction: "desc", cast: "number" };
    case "trending":
    default:
      return {
        key: "trending",
        column: sql`coalesce(${repos.trendingScore}, 0)`,
        direction: "desc",
        cast: "number",
      };
  }
}

function cursorValueFor(spec: SortSpec, cursorSortValue: string | number | null) {
  if (cursorSortValue === null || cursorSortValue === undefined) return null;
  if (spec.cast === "number") return Number(cursorSortValue);
  if (spec.cast === "timestamp") return new Date(String(cursorSortValue));
  return String(cursorSortValue);
}

/** Explore / category / goal / collection listing (keyset pagination). */
export async function listRepos(options: ExploreOptions): Promise<Paginated<RepoCard>> {
  const limit = normalizeLimit(options.limit);
  const spec = sortSpec(options);
  const conditions = filtersToConditions(options);
  const cursor = decodeCursor(options.cursor);

  if (cursor) {
    const value = cursorValueFor(spec, cursor.sortValue);
    if (value !== null) {
      const comparison =
        spec.direction === "desc"
          ? or(lt(spec.column, value), and(eq(spec.column, value), lt(repos.id, cursor.id)))
          : or(gt(spec.column, value), and(eq(spec.column, value), gt(repos.id, cursor.id)));
      if (comparison) conditions.push(comparison);
    }
  }

  const rows = await publishedBase(options.userId ?? null)
    .where(and(...conditions))
    .orderBy(
      spec.direction === "desc" ? desc(spec.column) : asc(spec.column),
      spec.direction === "desc" ? desc(repos.id) : asc(repos.id),
    )
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const items = await Promise.all(page.map((row) => toCard(row as CardRow)));

  let nextCursor: string | null = null;
  const last = page[page.length - 1] as CardRow | undefined;
  if (hasMore && last) {
    nextCursor = encodeCursor({
      sortValue: sortValueOf(spec, last),
      id: last.id,
    });
  }
  return { items, nextCursor };
}

function sortValueOf(spec: SortSpec, row: CardRow): string | number | null {
  switch (spec.key) {
    case "newest":
      return row.cursorPublishedAt ? new Date(row.cursorPublishedAt).toISOString() : null;
    case "stars":
      return Number(row.cursorStars ?? 0);
    case "stars7d":
      return Number(row.cursorStars7d ?? 0);
    case "stars30d":
      return Number(row.cursorStars30d ?? 0);
    case "saves":
      return Number(row.cursorSaves ?? 0);
    case "trending":
    default:
      return Number(row.cursorTrending ?? 0);
  }
}

export async function getRepoCardById(id: string, userId: string | null): Promise<RepoCard | null> {
  const rows = await publishedBase(userId).where(and(PUBLISHED, eq(repos.id, id))).limit(1);
  const row = rows[0];
  return row ? toCard(row as CardRow) : null;
}

export type RepoPageData = {
  repo: typeof repos.$inferSelect;
  media: Awaited<ReturnType<typeof getVideoMediaUrls>>;
  categories: { id: number; slug: string; name: string; color: string | null; isPrimary: boolean }[];
  goals: { id: number; slug: string; name: string; emoji: string | null }[];
  alternatives: RepoCard[];
  related: RepoCard[];
  isSaved: boolean;
  saveCount: number;
  video: typeof videos.$inferSelect | null;
};

/** Repo page data for the three states in spec section 5. */
export async function getRepoPageData(
  owner: string,
  name: string,
  userId: string | null,
): Promise<RepoPageData | null> {
  const rows = await db
    .select()
    .from(repos)
    .where(and(sql`lower(${repos.owner}) = ${owner.toLowerCase()}`, sql`lower(${repos.name}) = ${name.toLowerCase()}`))
    .limit(1);
  const repo = rows[0];
  if (!repo) return null;

  const [videoRows, categoryRows, goalRows, isSavedRows] = await Promise.all([
    db
      .select()
      .from(videos)
      .where(and(eq(videos.repoId, repo.id), eq(videos.isCurrent, true)))
      .limit(1),
    db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        color: categories.color,
        isPrimary: repoCategories.isPrimary,
      })
      .from(repoCategories)
      .innerJoin(categories, eq(categories.id, repoCategories.categoryId))
      .where(eq(repoCategories.repoId, repo.id))
      .orderBy(desc(repoCategories.isPrimary), asc(categories.sort)),
    db
      .select({ id: goals.id, slug: goals.slug, name: goals.name, emoji: goals.emoji })
      .from(repoGoals)
      .innerJoin(goals, eq(goals.id, repoGoals.goalId))
      .where(eq(repoGoals.repoId, repo.id))
      .orderBy(asc(goals.sort)),
    userId
      ? db
          .select({ repoId: favorites.repoId })
          .from(favorites)
          .where(and(eq(favorites.repoId, repo.id), eq(favorites.userId, userId)))
          .limit(1)
      : Promise.resolve([]),
  ]);

  const video = videoRows[0] ?? null;
  const media = await getVideoMediaUrls(video);

  const alternativeIds = await db
    .select({ altRepoId: repoAlternatives.altRepoId })
    .from(repoAlternatives)
    .where(eq(repoAlternatives.repoId, repo.id))
    .orderBy(asc(repoAlternatives.sort))
    .limit(4);

  const [alternatives, related] = await Promise.all([
    alternativeIds.length > 0
      ? Promise.all(
          alternativeIds.map(async (row) => getRepoCardById(row.altRepoId, userId)),
        ).then((cards) => cards.filter((card): card is RepoCard => Boolean(card)))
      : Promise.resolve([]),
    categoryRows.length > 0
      ? findRelated(
          repo.id,
          (categoryRows.find((row) => row.isPrimary) ?? categoryRows[0])?.id ?? null,
          userId,
        )
      : Promise.resolve([]),
  ]);

  return {
    repo,
    media,
    categories: categoryRows,
    goals: goalRows,
    alternatives,
    related,
    isSaved: isSavedRows.length > 0,
    saveCount: repo.saveCount,
    video,
  };
}

async function findRelated(
  repoId: string,
  preferredCategoryId: number | null,
  userId: string | null,
): Promise<RepoCard[]> {
  const primary = preferredCategoryId
    ? [{ categoryId: preferredCategoryId }]
    : await db
        .select({ categoryId: repoCategories.categoryId })
        .from(repoCategories)
        .where(eq(repoCategories.repoId, repoId))
        .limit(1);
  const categoryId = primary[0]?.categoryId;
  if (!categoryId) return [];

  const rows = await publishedBase(userId)
    .where(
      and(
        PUBLISHED,
        sql`${repos.id} <> ${repoId}`,
        sql`exists (select 1 from repo_categories rcr where rcr.repo_id = ${repos.id} and rcr.category_id = ${categoryId})`,
      ),
    )
    .orderBy(desc(repos.trendingScore))
    .limit(4);
  return Promise.all(rows.map((row) => toCard(row as CardRow)));
}

/** Feed items: trending with a per-session shuffle among the top 100. */
export async function getFeedRepos(options: {
  category?: string;
  limit?: number;
  seed?: string;
  userId?: string | null;
}): Promise<RepoCard[]> {
  const limit = normalizeLimit(options.limit ?? 60);
  const conditions: SQL[] = [PUBLISHED, eq(videos.status, "published")];
  if (options.category) {
    conditions.push(
      sql`exists (
        select 1 from repo_categories rc join categories c on c.id = rc.category_id
        where rc.repo_id = ${repos.id} and c.slug = ${options.category}
      )`,
    );
  }
  const rows = await publishedBase(options.userId ?? null)
    .where(and(...conditions))
    .orderBy(desc(repos.trendingScore), desc(repos.id))
    .limit(100);
  const cards = await Promise.all(rows.map((row) => toCard(row as CardRow)));
  const seed = hashSeed(options.seed ?? "session");
  const shuffled = seededShuffle(cards, seed);
  return shuffled.slice(0, limit);
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Home page sections (spec section 5). Empty sections hide themselves. */
export async function getHomeData(userId: string | null) {
  const [trendingRows, staffPicksRows, newestRows, collectionRows, categoryRows, goalRows] =
    await Promise.all([
      publishedBase(userId).where(PUBLISHED).orderBy(desc(repos.trendingScore)).limit(12),
      publishedBase(userId)
        .where(and(PUBLISHED, isNotNull(repos.featuredRank)))
        .orderBy(asc(repos.featuredRank))
        .limit(12),
      publishedBase(userId).where(PUBLISHED).orderBy(desc(repos.publishedAt)).limit(12),
      db
        .select({
          id: collections.id,
          slug: collections.slug,
          title: collections.title,
          description: collections.description,
          count: sql<number>`(select count(*) from collection_items ci where ci.collection_id = ${collections.id})`,
        })
        .from(collections)
        .where(eq(collections.isPublished, true))
        .orderBy(asc(collections.sort))
        .limit(3),
      db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sort)),
      db.select().from(goals).where(eq(goals.isActive, true)).orderBy(asc(goals.sort)),
    ]);

  const [trending, staffPicks, newest] = await Promise.all([
    Promise.all(trendingRows.map((row) => toCard(row as CardRow))),
    Promise.all(staffPicksRows.map((row) => toCard(row as CardRow))),
    Promise.all(newestRows.map((row) => toCard(row as CardRow))),
  ]);

  return { trending, staffPicks, newest, collections: collectionRows, categories: categoryRows, goals: goalRows };
}

export async function getPublishedCollections() {
  return db
    .select({
      id: collections.id,
      slug: collections.slug,
      title: collections.title,
      description: collections.description,
      count: sql<number>`(select count(*) from collection_items ci where ci.collection_id = ${collections.id})`,
    })
    .from(collections)
    .where(eq(collections.isPublished, true))
    .orderBy(asc(collections.sort), desc(collections.createdAt));
}

export async function getCollectionDetail(slug: string, userId: string | null) {
  const rows = await db.select().from(collections).where(eq(collections.slug, slug)).limit(1);
  const collection = rows[0];
  if (!collection) return null;
  const items = await db
    .select({ repoId: collectionItems.repoId, position: collectionItems.position, blurb: collectionItems.blurb })
    .from(collectionItems)
    .where(eq(collectionItems.collectionId, collection.id))
    .orderBy(asc(collectionItems.position));
  const cards = await Promise.all(items.map((item) => getRepoCardById(item.repoId, userId)));
  return {
    collection,
    items: cards
      .map((card, index) => ({ card, blurb: items[index]?.blurb ?? null }))
      .filter((entry): entry is { card: RepoCard; blurb: string | null } => Boolean(entry.card)),
  };
}

export async function getTaxonomy() {
  const [categoryRows, goalRows] = await Promise.all([
    db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sort)),
    db.select().from(goals).where(eq(goals.isActive, true)).orderBy(asc(goals.sort)),
  ]);
  return { categories: categoryRows, goals: goalRows };
}

export async function getCategoryBySlug(slug: string) {
  const rows = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  return rows[0] ?? null;
}

export async function getGoalBySlug(slug: string) {
  const rows = await db.select().from(goals).where(eq(goals.slug, slug)).limit(1);
  return rows[0] ?? null;
}

export const DIFFICULTY_VALUES = DIFFICULTY;

/** slug -> repo list for search results page. */
export async function searchRepos(term: string, limit: number, userId: string | null): Promise<RepoCard[]> {
  const trimmed = term.trim();
  if (!trimmed) return [];
  const like = `%${trimmed.replace(/[%_]/g, "")}%`;
  const rows = await publishedBase(userId)
    .where(
      and(
        PUBLISHED,
        sql`(${repos.searchTsv} @@ websearch_to_tsquery('english', ${trimmed})
          or ${repos.title} ilike ${like}
          or (${repos.owner} || '/' || ${repos.name}) ilike ${like}
          or similarity(coalesce(${repos.title}, ''), ${trimmed}) > 0.25)`,
      ),
    )
    .orderBy(desc(repos.trendingScore))
    .limit(limit);
  return Promise.all(rows.map((row) => toCard(row as CardRow)));
}
