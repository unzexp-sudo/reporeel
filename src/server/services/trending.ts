import { eq, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { repos, repoStatsDaily } from "@/server/db/schema";

/**
 * Trending score (spec section 8). The formula and constants live in exactly one
 * place so it is unit-testable and reused by both the seed and the scheduled
 * trending.recompute job:
 *
 *   0.5 x percent_rank(stars_delta_7d)
 * + 0.2 x percent_rank(stars_delta_1d)
 * + 0.15 x percent_rank(views_7d)
 * + 0.15 x percent_rank(saves in the last 7 days)
 */

export const TRENDING_WEIGHTS = {
  stars7d: 0.5,
  stars1d: 0.2,
  views7d: 0.15,
  saves7d: 0.15,
} as const;

/**
 * PostgreSQL percent_rank: (rank - 1) / (n - 1), where rank is 1-based and ties
 * share the lowest rank. A single value has rank 0.
 */
export function percentRank(values: number[]): number[] {
  const n = values.length;
  if (n === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const rankOf = new Map<number, number>();
  for (let index = 0; index < n; index += 1) {
    const value = sorted[index]!;
    if (!rankOf.has(value)) rankOf.set(value, index + 1);
  }
  return values.map((value) => {
    if (n === 1) return 0;
    const rank = rankOf.get(value) ?? 1;
    return (rank - 1) / (n - 1);
  });
}

export type TrendingRankInput = {
  starsDelta7d: number;
  starsDelta1d: number;
  views7d: number;
  saves7d: number;
};

/** Pure score from already-percent-ranked inputs. */
export function computeTrendingScore(ranks: TrendingRankInput): number {
  return (
    TRENDING_WEIGHTS.stars7d * ranks.starsDelta7d +
    TRENDING_WEIGHTS.stars1d * ranks.starsDelta1d +
    TRENDING_WEIGHTS.views7d * ranks.views7d +
    TRENDING_WEIGHTS.saves7d * ranks.saves7d
  );
}

/** Recompute trending_score for every published repo (idempotent). */
export async function recomputeTrendingScores(): Promise<number> {
  const rows = await db
    .select({
      id: repos.id,
      starsDelta1d: repos.starsDelta1d,
      starsDelta7d: repos.starsDelta7d,
      views7d: repos.views7d,
    })
    .from(repos)
    .where(eq(repos.status, "published"));

  if (rows.length === 0) return 0;

  const savesRows = await db
    .select({
      repoId: repoStatsDaily.repoId,
      saves: sql<number>`coalesce(sum(${repoStatsDaily.saves}), 0)`,
    })
    .from(repoStatsDaily)
    .where(sql`${repoStatsDaily.day} >= (current_date - interval '6 days')`)
    .groupBy(repoStatsDaily.repoId);

  const savesByRepo = new Map<string, number>(savesRows.map((row) => [row.repoId, Number(row.saves)]));

  const stars7d = percentRank(rows.map((row) => row.starsDelta7d));
  const stars1d = percentRank(rows.map((row) => row.starsDelta1d));
  const views7d = percentRank(rows.map((row) => row.views7d));
  const saves7d = percentRank(rows.map((row) => savesByRepo.get(row.id) ?? 0));

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!;
    const score = computeTrendingScore({
      starsDelta7d: stars7d[index]!,
      starsDelta1d: stars1d[index]!,
      views7d: views7d[index]!,
      saves7d: saves7d[index]!,
    });
    await db
      .update(repos)
      .set({ trendingScore: String(score.toFixed(4)), updatedAt: new Date() })
      .where(eq(repos.id, row.id));
  }

  return rows.length;
}
