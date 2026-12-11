import { and, asc, count, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db";
import {
  categories,
  goals,
  repoAlternatives,
  repoCategories,
  repoGoals,
  repos,
  starSnapshots,
  videos,
} from "@/server/db/schema";
import { notFound, unprocessable } from "@/server/api/errors";
import { withAudit } from "@/server/services/audit";
import { normalizeLimit } from "@/lib/cursor";
import { repoFullName } from "@/lib/utils";
import { sendJob } from "@/server/jobs/queue";
import { getVideoMediaUrls } from "@/server/media/sign";
import type { RepoEditorialPatch } from "@/lib/validators/repo";
import type { RepoStatus } from "@/lib/constants";
import { z } from "zod";
import {
  adminAudit,
  ilikePattern,
  keysetWhere,
  nextCursor,
  resolveCursor,
  type AdminActor,
  type AdminMeta,
  type Page,
} from "@/server/services/admin/shared";
import { adminListQuerySchema, queueQuerySchema } from "@/server/services/admin/schemas";
import { publishVideoTransaction } from "@/server/services/admin/videos-admin";

/**
 * Admin catalog read/write (spec section 12.3): the triage queue, the repo
 * editor and lifecycle decisions. The public read layer in services/repos.ts is
 * untouched.
 */

type QueueQuery = z.infer<typeof queueQuerySchema>;
type AdminListQuery = z.infer<typeof adminListQuerySchema>;

export type RepoListRow = {
  id: string;
  owner: string;
  name: string;
  title: string | null;
  tagline: string | null;
  stars: number;
  status: RepoStatus;
  aiScore: string | number | null;
  featuredRank: number | null;
  hasVideo: boolean;
  createdAt: Date;
  updatedAt: Date;
};

function aiMetaRecord(repo: { aiMeta: unknown }): Record<string, unknown> {
  if (repo && typeof repo.aiMeta === "object" && repo.aiMeta !== null) {
    return repo.aiMeta as Record<string, unknown>;
  }
  return {};
}

function riskFlags(meta: Record<string, unknown>): string[] {
  const flags = meta.risk_flags;
  if (Array.isArray(flags)) return flags.map(String);
  return [];
}

function reasoning(meta: Record<string, unknown>): string | null {
  const value = meta.reasoning;
  return typeof value === "string" ? value : null;
}

function repoSignals(repo: typeof repos.$inferSelect, meta: Record<string, unknown>) {
  return {
    stars: repo.stars,
    starsDelta1d: repo.starsDelta1d,
    starsDelta7d: repo.starsDelta7d,
    starsDelta30d: repo.starsDelta30d,
    license: repo.licenseSpdx,
    lastPushedAt: repo.ghPushedAt,
    hasInstaller: repo.hasInstaller,
    hasDocker: repo.hasDocker,
    demoUrl: repo.demoUrl,
    aiScore: repo.aiScore,
    reasoning: reasoning(meta),
    riskFlags: riskFlags(meta),
  };
}

const AI_SCORE_SORT: SQL<unknown> = sql`coalesce(${repos.aiScore}, 0)`;

const REPO_LIST_COLUMNS = {
  id: repos.id,
  owner: repos.owner,
  name: repos.name,
  title: repos.title,
  tagline: repos.tagline,
  stars: repos.stars,
  status: repos.status,
  aiScore: repos.aiScore,
  featuredRank: repos.featuredRank,
  hasVideo: sql<boolean>`exists (select 1 from videos v where v.repo_id = ${repos.id})`,
  createdAt: repos.createdAt,
  updatedAt: repos.updatedAt,
};

export async function listQueue(query: QueueQuery): Promise<Page<RepoListRow>> {
  const limit = normalizeLimit(query.limit);
  const conditions: SQL<unknown>[] = [inArray(repos.status, ["candidate", "snoozed"])];
  const term = query.q?.trim();
  if (term) {
    const like = ilikePattern(term);
    conditions.push(
      or(
        sql`(${repos.owner} || '/' || ${repos.name}) ilike ${like}`,
        repos.title ? sql`${repos.title} ilike ${like}` : sql`false`,
        repos.tagline ? sql`${repos.tagline} ilike ${like}` : sql`false`,
      ) as SQL<unknown>,
    );
  }
  if (query.category) {
    conditions.push(
      sql`exists (select 1 from repo_categories rc join categories c on c.id = rc.category_id where rc.repo_id = ${repos.id} and c.slug = ${query.category})`,
    );
  }
  if (query.minScore !== undefined) {
    conditions.push(sql`coalesce(${repos.aiScore}, 0) >= ${query.minScore}`);
  }
  if (query.maxScore !== undefined) {
    conditions.push(sql`coalesce(${repos.aiScore}, 0) <= ${query.maxScore}`);
  }

  // Stars is the sane order right after a topic import: nothing has an AI
  // score yet, and every imported row would otherwise share a score of zero.
  const byStars = query.sort === "stars";
  const sortExpr: SQL<unknown> = byStars ? sql`${repos.stars}` : AI_SCORE_SORT;

  const cursor = resolveCursor(query.cursor);
  if (cursor) {
    const cond = keysetWhere(sortExpr, "desc", cursor, sql`${repos.id}`, Number(cursor.sortValue ?? 0));
    if (cond) conditions.push(cond);
  }

  const rows = await db
    .select(REPO_LIST_COLUMNS)
    .from(repos)
    .where(and(...conditions))
    .orderBy(desc(sortExpr), desc(repos.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return {
    items: page.map((row) => ({ ...row })),
    nextCursor: nextCursor(last, hasMore, last ? Number(byStars ? last.stars : (last.aiScore ?? 0)) : null),
  };
}

export async function listReposAdmin(query: AdminListQuery): Promise<Page<RepoListRow>> {
  const limit = normalizeLimit(query.limit);
  const conditions: SQL<unknown>[] = [];
  if (query.status) conditions.push(eq(repos.status, query.status as RepoStatus));
  const term = query.q?.trim();
  if (term) {
    const like = ilikePattern(term);
    conditions.push(
      or(
        sql`(${repos.owner} || '/' || ${repos.name}) ilike ${like}`,
        repos.title ? sql`${repos.title} ilike ${like}` : sql`false`,
        repos.tagline ? sql`${repos.tagline} ilike ${like}` : sql`false`,
      ) as SQL<unknown>,
    );
  }

  const sortBy = query.sort ?? "updated_at";
  const direction = query.dir === "asc" ? "asc" : "desc";
  const sortColumn: SQL<unknown> =
    sortBy === "stars"
      ? sql`${repos.stars}`
      : sortBy === "title"
        ? sql`${repos.title}`
        : sortBy === "created_at"
          ? sql`${repos.createdAt}`
          : sql`${repos.updatedAt}`;

  const cursor = resolveCursor(query.cursor);
  if (cursor) {
    const value: string | number | Date =
      sortBy === "stars"
        ? Number(cursor.sortValue ?? 0)
        : sortBy === "title"
          ? String(cursor.sortValue ?? "")
          : new Date(String(cursor.sortValue ?? Date.now()));
    const cond = keysetWhere(sortColumn, direction, cursor, sql`${repos.id}`, value);
    if (cond) conditions.push(cond);
  }

  const rows = await db
    .select(REPO_LIST_COLUMNS)
    .from(repos)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(direction === "desc" ? desc(sortColumn) : asc(sortColumn), desc(repos.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  let lastSort: string | number | null = null;
  if (last) {
    if (sortBy === "stars") lastSort = Number(last.stars);
    else if (sortBy === "title") lastSort = last.title ?? "";
    else lastSort = new Date(sortBy === "created_at" ? last.createdAt : last.updatedAt).toISOString();
  }
  return { items: page.map((row) => ({ ...row })), nextCursor: nextCursor(last, hasMore, lastSort) };
}

export type RepoAdminDetail = {
  repo: typeof repos.$inferSelect;
  categories: { id: number; slug: string; name: string; color: string | null; isPrimary: boolean }[];
  goals: { id: number; slug: string; name: string; emoji: string | null }[];
  alternatives: { id: string; owner: string; name: string; title: string | null }[];
  videos: typeof videos.$inferSelect[];
  video: typeof videos.$inferSelect | null;
  media: Awaited<ReturnType<typeof getVideoMediaUrls>>;
  signals: ReturnType<typeof repoSignals>;
  aiMeta: Record<string, unknown>;
};

export async function getRepoAdmin(id: string): Promise<RepoAdminDetail | null> {
  const rows = await db.select().from(repos).where(eq(repos.id, id)).limit(1);
  const repo = rows[0];
  if (!repo) return null;

  const [videoRows, categoryRows, goalRows, altRows] = await Promise.all([
    db.select().from(videos).where(eq(videos.repoId, id)).orderBy(desc(videos.version)).limit(20),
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
      .where(eq(repoCategories.repoId, id))
      .orderBy(desc(repoCategories.isPrimary), asc(categories.sort)),
    db
      .select({ id: goals.id, slug: goals.slug, name: goals.name, emoji: goals.emoji })
      .from(repoGoals)
      .innerJoin(goals, eq(goals.id, repoGoals.goalId))
      .where(eq(repoGoals.repoId, id))
      .orderBy(asc(goals.sort)),
    db
      .select({ id: repos.id, owner: repos.owner, name: repos.name, title: repos.title })
      .from(repoAlternatives)
      .innerJoin(repos, eq(repos.id, repoAlternatives.altRepoId))
      .where(eq(repoAlternatives.repoId, id))
      .orderBy(asc(repoAlternatives.sort)),
  ]);

  const video = videoRows.find((row) => row.isCurrent) ?? videoRows[0] ?? null;
  const meta = aiMetaRecord(repo);
  return {
    repo,
    categories: categoryRows,
    goals: goalRows,
    alternatives: altRows,
    videos: videoRows,
    video,
    media: await getVideoMediaUrls(video),
    signals: repoSignals(repo, meta),
    aiMeta: meta,
  };
}

export async function getStarHistory(id: string): Promise<{ day: string; stars: number; forks: number }[]> {
  const rows = await db
    .select()
    .from(starSnapshots)
    .where(eq(starSnapshots.repoId, id))
    .orderBy(asc(starSnapshots.day))
    .limit(400);
  return rows.map((row) => ({ day: row.day, stars: row.stars, forks: row.forks }));
}

export async function patchRepoEditorial(
  actor: AdminActor,
  meta: AdminMeta,
  id: string,
  patch: RepoEditorialPatch,
): Promise<RepoAdminDetail> {
  const before = await getRepoAdmin(id);
  if (!before) throw notFound();

  await withAudit(
    {
      ...adminAudit(actor, meta, "repo.edit", "repo", id),
      before: { title: before.repo.title, tagline: before.repo.tagline, status: before.repo.status },
      after: { ...patch },
    },
    async () => {
      const fields: Partial<typeof repos.$inferInsert> = {};
      if (patch.title !== undefined) fields.title = patch.title;
      if (patch.tagline !== undefined) fields.tagline = patch.tagline;
      if (patch.summary !== undefined) fields.summary = patch.summary;
      if (patch.whoFor !== undefined) fields.whoFor = patch.whoFor;
      if (patch.whatYouNeed !== undefined) fields.whatYouNeed = patch.whatYouNeed;
      if (patch.difficulty !== undefined) fields.difficulty = patch.difficulty;
      if (patch.cost !== undefined) fields.cost = patch.cost;
      if (patch.needsGpu !== undefined) fields.needsGpu = patch.needsGpu;
      if (patch.platforms !== undefined) fields.platforms = patch.platforms;
      if (patch.demoUrl !== undefined) fields.demoUrl = patch.demoUrl;
      if (patch.howToSteps !== undefined) fields.howToSteps = patch.howToSteps;
      if (patch.featured === true) {
        if (patch.featuredRank !== undefined && patch.featuredRank !== null) {
          fields.featuredRank = patch.featuredRank;
        } else {
          const top = await db.select({ max: sql<number | null>`max(${repos.featuredRank})` }).from(repos);
          fields.featuredRank = (Number(top[0]?.max ?? 0) || 0) + 1;
        }
      } else if (patch.featured === false) {
        fields.featuredRank = null;
      } else if (patch.featuredRank !== undefined) {
        fields.featuredRank = patch.featuredRank;
      }
      if (Object.keys(fields).length > 0) {
        await db.update(repos).set(fields).where(eq(repos.id, id));
      }
      if (patch.categoryIds !== undefined || patch.primaryCategoryId !== undefined) {
        await db.delete(repoCategories).where(eq(repoCategories.repoId, id));
        const ids = [...new Set(patch.categoryIds ?? [])];
        const primary = patch.primaryCategoryId ?? ids[0] ?? null;
        if (ids.length > 0) {
          await db
            .insert(repoCategories)
            .values(ids.map((categoryId) => ({ repoId: id, categoryId, isPrimary: categoryId === primary })));
        }
      }
      if (patch.goalIds !== undefined) {
        await db.delete(repoGoals).where(eq(repoGoals.repoId, id));
        const ids = [...new Set(patch.goalIds)];
        if (ids.length > 0) {
          await db.insert(repoGoals).values(ids.map((goalId) => ({ repoId: id, goalId })));
        }
      }
      if (patch.alternativeRepoIds !== undefined) {
        await db.delete(repoAlternatives).where(eq(repoAlternatives.repoId, id));
        if (patch.alternativeRepoIds.length > 0) {
          await db
            .insert(repoAlternatives)
            .values(patch.alternativeRepoIds.map((altRepoId, index) => ({ repoId: id, altRepoId, sort: index })));
        }
      }
    },
  );

  return (await getRepoAdmin(id))!;
}

async function copyAiTaxonomy(repoId: string, meta: Record<string, unknown>): Promise<void> {
  const existing = await db
    .select({ repoId: repoCategories.repoId })
    .from(repoCategories)
    .where(eq(repoCategories.repoId, repoId))
    .limit(1);
  if (existing.length > 0) return;

  const primarySlug = typeof meta.primary_category_slug === "string" ? meta.primary_category_slug : null;
  const goalSlugs = Array.isArray(meta.goal_slugs) ? meta.goal_slugs.map(String) : [];
  const categoryRows = primarySlug
    ? await db.select().from(categories).where(eq(categories.slug, primarySlug)).limit(1)
    : [];
  const primary = categoryRows[0];
  if (primary) {
    await db.insert(repoCategories).values({ repoId, categoryId: primary.id, isPrimary: true });
  }
  if (goalSlugs.length > 0) {
    const goalRows = await db.select().from(goals).where(inArray(goals.slug, goalSlugs));
    if (goalRows.length > 0) {
      await db.insert(repoGoals).values(goalRows.map((goal) => ({ repoId, goalId: goal.id })));
    }
  }
}

export type RepoDecision = {
  action: "approve" | "reject" | "snooze" | "hide" | "publish" | "delist" | "resync" | "regenerate-ai" | "mark-duplicate";
  reason?: string;
  snoozeDays?: 7 | 30 | 90;
  duplicateOfRepoId?: string;
};

export async function applyRepoDecision(
  actor: AdminActor,
  meta: AdminMeta,
  id: string,
  decision: RepoDecision,
): Promise<{ repoId: string; status: RepoStatus; queued?: boolean }> {
  const rows = await db.select().from(repos).where(eq(repos.id, id)).limit(1);
  const repo = rows[0];
  if (!repo) throw notFound();
  const metaValue = aiMetaRecord(repo);

  switch (decision.action) {
    case "approve": {
      await withAudit(
        { ...adminAudit(actor, meta, "repo.approve", "repo", id), before: { status: repo.status }, after: { status: "approved" } },
        async () => {
          await db
            .update(repos)
            .set({ status: "approved", snoozedUntil: null, rejectReason: null })
            .where(eq(repos.id, id));
          await copyAiTaxonomy(id, metaValue);
        },
      );
      // An approved repo enters the content pipeline and asks for a first script.
      // Imported lazily to keep the admin modules free of import cycles, and
      // wrapped so a queue outage can never fail the approval itself.
      try {
        const { startPipeline } = await import("@/server/services/admin/pipeline");
        await startPipeline(id);
      } catch (error) {
        console.error("[pipeline] could not start for repo", id, error);
      }
      return { repoId: id, status: "approved" };
    }
    case "reject": {
      await withAudit(
        { ...adminAudit(actor, meta, "repo.reject", "repo", id), before: { status: repo.status }, after: { status: "rejected", reason: decision.reason } },
        async () => {
          await db
            .update(repos)
            .set({ status: "rejected", rejectReason: decision.reason ?? null, snoozedUntil: null })
            .where(eq(repos.id, id));
        },
      );
      return { repoId: id, status: "rejected" };
    }
    case "snooze": {
      const days = decision.snoozeDays ?? 7;
      const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      await withAudit(
        { ...adminAudit(actor, meta, "repo.snooze", "repo", id), before: { status: repo.status }, after: { status: "snoozed", snoozedUntil: until.toISOString() } },
        async () => {
          await db.update(repos).set({ status: "snoozed", snoozedUntil: until }).where(eq(repos.id, id));
        },
      );
      return { repoId: id, status: "snoozed" };
    }
    case "hide": {
      await withAudit(
        { ...adminAudit(actor, meta, "repo.hide", "repo", id), before: { status: repo.status }, after: { status: "hidden" } },
        async () => {
          await db.update(repos).set({ status: "hidden" }).where(eq(repos.id, id));
        },
      );
      return { repoId: id, status: "hidden" };
    }
    case "delist": {
      await withAudit(
        { ...adminAudit(actor, meta, "repo.delist", "repo", id), before: { status: repo.status }, after: { status: "delisted", reason: decision.reason } },
        async () => {
          await db
            .update(repos)
            .set({ status: "delisted", rejectReason: decision.reason ?? "Delisted" })
            .where(eq(repos.id, id));
        },
      );
      return { repoId: id, status: "delisted" };
    }
    case "mark-duplicate": {
      const duplicateOf = decision.duplicateOfRepoId;
      const dupRow = duplicateOf
        ? await db.select({ owner: repos.owner, name: repos.name }).from(repos).where(eq(repos.id, duplicateOf)).limit(1)
        : [];
      const label = dupRow[0] ? repoFullName(dupRow[0].owner, dupRow[0].name) : (duplicateOf ?? "existing repo");
      await withAudit(
        {
          ...adminAudit(actor, meta, "repo.mark_duplicate", "repo", id),
          before: { status: repo.status },
          after: { status: "rejected", duplicateOf: label },
        },
        async () => {
          await db
            .update(repos)
            .set({ status: "rejected", rejectReason: `Duplicate of ${label}` })
            .where(eq(repos.id, id));
        },
      );
      return { repoId: id, status: "rejected" };
    }
    case "publish": {
      const video = await db
        .select()
        .from(videos)
        .where(and(eq(videos.repoId, id), eq(videos.isCurrent, true)))
        .limit(1);
      const current = video[0];
      if (!current || (current.status !== "ready" && current.status !== "published")) {
        throw unprocessable("This repo has no processed video ready to publish.");
      }
      await publishVideoTransaction(current.id, actor, meta);
      return { repoId: id, status: "published" };
    }
    case "resync": {
      await withAudit(
        { ...adminAudit(actor, meta, "repo.resync", "repo", id) },
        async () => {
          await sendJob("repos.sync", { repoIds: [id] });
        },
      );
      return { repoId: id, status: repo.status, queued: true };
    }
    case "regenerate-ai": {
      await withAudit(
        { ...adminAudit(actor, meta, "repo.regenerate_ai", "repo", id) },
        async () => {
          await sendJob("ingest.manual", { urls: [`https://github.com/${repo.owner}/${repo.name}`], forceRegenerate: true });
        },
      );
      return { repoId: id, status: repo.status, queued: true };
    }
    default:
      throw unprocessable("Unknown decision.");
  }
}

export async function bulkDecision(
  actor: AdminActor,
  meta: AdminMeta,
  ids: string[],
  decision: { action: "approve" | "reject" | "snooze"; reason?: string; snoozeDays?: 7 | 30 | 90 },
): Promise<{ updated: number }> {
  const rows = await db.select({ id: repos.id }).from(repos).where(inArray(repos.id, ids));
  for (const repo of rows) {
    await applyRepoDecision(actor, meta, repo.id, decision);
  }
  return { updated: rows.length };
}

export async function addRepos(actor: AdminActor, meta: AdminMeta, urls: string[]): Promise<{ queued: string[]; invalid: string[] }> {
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const url of urls) {
    const parsed = url.match(/github\.com\/([^/\s?#]+)\/([^/\s?#]+)/i);
    if (parsed) valid.push(`https://github.com/${parsed[1]}/${parsed[2]}`);
    else invalid.push(url);
  }
  if (valid.length > 0) {
    await withAudit(
      { ...adminAudit(actor, meta, "repo.add", "repos", null), after: { count: valid.length } },
      async () => {
        await sendJob("ingest.manual", { urls: valid });
      },
    );
  }
  return { queued: valid, invalid };
}

export async function similarPublished(repoId: string, limit = 6): Promise<{ id: string; owner: string; name: string; title: string | null; stars: number }[]> {
  const catRows = await db
    .select({ categoryId: repoCategories.categoryId })
    .from(repoCategories)
    .where(eq(repoCategories.repoId, repoId))
    .limit(1);
  const categoryId = catRows[0]?.categoryId;

  return db
    .select({
      id: repos.id,
      owner: repos.owner,
      name: repos.name,
      title: repos.title,
      stars: repos.stars,
    })
    .from(repos)
    .where(
      and(
        eq(repos.status, "published"),
        sql`${repos.id} <> ${repoId}`,
        categoryId
          ? sql`exists (select 1 from repo_categories rc where rc.repo_id = ${repos.id} and rc.category_id = ${categoryId})`
          : sql`true`,
      ),
    )
    .orderBy(desc(repos.stars))
    .limit(limit);
}

export async function publishedReposForPicker(q?: string, limit = 25): Promise<{ id: string; owner: string; name: string; title: string | null; stars: number }[]> {
  const conditions: SQL<unknown>[] = [eq(repos.status, "published")];
  const term = q?.trim();
  if (term) {
    const like = ilikePattern(term);
    conditions.push(
      or(
        sql`(${repos.owner} || '/' || ${repos.name}) ilike ${like}`,
        repos.title ? sql`${repos.title} ilike ${like}` : sql`false`,
      ) as SQL<unknown>,
    );
  }
  return db
    .select({ id: repos.id, owner: repos.owner, name: repos.name, title: repos.title, stars: repos.stars })
    .from(repos)
    .where(and(...conditions))
    .orderBy(desc(repos.stars))
    .limit(limit);
}

export async function getAdminTaxonomy() {
  const [categoryRows, goalRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sort)),
    db.select().from(goals).orderBy(asc(goals.sort)),
  ]);
  return { categories: categoryRows, goals: goalRows };
}

export async function countReposByStatus(): Promise<Record<RepoStatus, number>> {
  const rows = await db
    .select({ status: repos.status, n: count() })
    .from(repos)
    .groupBy(repos.status);
  const out: Record<RepoStatus, number> = {
    candidate: 0,
    snoozed: 0,
    approved: 0,
    published: 0,
    hidden: 0,
    rejected: 0,
    delisted: 0,
  };
  for (const row of rows) out[row.status] = row.n;
  return out;
}
