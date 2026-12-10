import { and, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { events, repoStatsDaily, repos } from "@/server/db/schema";

/**
 * stats.rollup (spec section 13): aggregate raw events into repo_stats_daily
 * for the current UTC day, then refresh views_7d on published repos. Idempotent
 * because the daily row is upserted on its composite key.
 */
export async function rollupEvents(): Promise<number> {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  const dayString = day.toISOString().slice(0, 10);

  const rows = await db
    .select({
      repoId: events.repoId,
      type: events.type,
      count: sql<number>`count(*)::int`,
    })
    .from(events)
    .where(and(gte(events.ts, day), isNotNull(events.repoId)))
    .groupBy(events.repoId, events.type);

  type Accum = { views: number; plays: number; completes: number; saves: number; shares: number; opens: number };
  const byRepo = new Map<string, Accum>();
  for (const row of rows) {
    if (!row.repoId) continue;
    const accum = byRepo.get(row.repoId) ?? { views: 0, plays: 0, completes: 0, saves: 0, shares: 0, opens: 0 };
    const count = Number(row.count);
    if (row.type === "repo_view") accum.views += count;
    else if (row.type === "play") accum.plays += count;
    else if (row.type === "play_complete") accum.completes += count;
    else if (row.type === "save") accum.saves += count;
    else if (row.type === "share") accum.shares += count;
    else if (row.type === "open_github" || row.type === "try_it") accum.opens += count;
    byRepo.set(row.repoId, accum);
  }

  let updated = 0;
  for (const [repoId, accum] of byRepo) {
    await db
      .insert(repoStatsDaily)
      .values({ repoId, day: dayString, ...accum })
      .onConflictDoUpdate({
        target: [repoStatsDaily.repoId, repoStatsDaily.day],
        set: { ...accum },
      });
    updated += 1;
  }

  await updateViews7d();
  return updated;
}

/** Refresh views_7d on published repos from the last 7 daily rows. */
export async function updateViews7d(): Promise<void> {
  const rows = await db
    .select({
      repoId: repoStatsDaily.repoId,
      views: sql<number>`coalesce(sum(${repoStatsDaily.views}), 0)`,
    })
    .from(repoStatsDaily)
    .where(sql`${repoStatsDaily.day} >= (current_date - interval '6 days')`)
    .groupBy(repoStatsDaily.repoId);

  for (const row of rows) {
    await db
      .update(repos)
      .set({ views7d: Number(row.views), updatedAt: new Date() })
      .where(eq(repos.id, row.repoId));
  }
}
