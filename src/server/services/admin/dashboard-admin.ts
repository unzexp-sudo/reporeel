import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db, getSql } from "@/server/db";
import { aiUsage, authUser, events, ingestRuns, repoRequests, repos, videos } from "@/server/db/schema";
import { jobQueueStats } from "@/server/jobs/queue";
import { countReposByStatus } from "@/server/services/admin/repos-admin";

/** Admin dashboard (spec section 12.3): KPIs, charts, top repos, health strip. */

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 86_400_000);
}

async function countEvents(type: string, since: Date): Promise<number> {
  const rows = await db.select({ n: count() }).from(events).where(and(eq(events.type, type), gte(events.ts, since)));
  return rows[0]?.n ?? 0;
}

async function distinctVisitors(since: Date): Promise<number> {
  const rows = await db
    .select({ n: sql<number>`count(distinct ${events.anonId})` })
    .from(events)
    .where(gte(events.ts, since));
  return rows[0]?.n ?? 0;
}

async function countUsers(since: Date): Promise<number> {
  const rows = await db.select({ n: count() }).from(authUser).where(gte(authUser.createdAt, since));
  return rows[0]?.n ?? 0;
}

async function countRequests(since: Date): Promise<number> {
  const rows = await db.select({ n: count() }).from(repoRequests).where(gte(repoRequests.createdAt, since));
  return rows[0]?.n ?? 0;
}

async function mediaBytes(): Promise<number> {
  const root = join(process.cwd(), ".local-media");
  let total = 0;
  async function walk(dir: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = join(dir, entry);
      try {
        const info = await stat(path);
        if (info.isDirectory()) await walk(path);
        else total += info.size;
      } catch {
        // ignore transient stat failures
      }
    }
  }
  await walk(root);
  return total;
}

async function getDailyPlays(days: number): Promise<{ day: string; plays: number }[]> {
  const sqlClient = getSql();
  return sqlClient.unsafe(
    "select to_char(d.day, " + String.fromCharCode(39) + "YYYY-MM-DD" + String.fromCharCode(39) + ") as day, coalesce(count(e.id), 0)::int as plays " +
    "from generate_series(now() - interval " + String.fromCharCode(39) + (days - 1) + " days" + String.fromCharCode(39) + ", now(), interval " + String.fromCharCode(39) + "1 day" + String.fromCharCode(39) + ") as d(day) " +
    "left join events e on e.type = " + String.fromCharCode(39) + "play" + String.fromCharCode(39) + " and e.ts >= d.day and e.ts < d.day + interval " + String.fromCharCode(39) + "1 day" + String.fromCharCode(39) + " " +
    "group by d.day order by d.day",
  ) as Promise<{ day: string; plays: number }[]>;
}

async function getDailySignups(days: number): Promise<{ day: string; signups: number }[]> {
  const sqlClient = getSql();
  return sqlClient.unsafe(
    "select to_char(d.day, " + String.fromCharCode(39) + "YYYY-MM-DD" + String.fromCharCode(39) + ") as day, coalesce(count(u.id), 0)::int as signups " +
    "from generate_series(now() - interval " + String.fromCharCode(39) + (days - 1) + " days" + String.fromCharCode(39) + ", now(), interval " + String.fromCharCode(39) + "1 day" + String.fromCharCode(39) + ") as d(day) " +
    "left join auth_user u on u.created_at >= d.day and u.created_at < d.day + interval " + String.fromCharCode(39) + "1 day" + String.fromCharCode(39) + " " +
    "group by d.day order by d.day",
  ) as Promise<{ day: string; signups: number }[]>;
}

async function getTopRepos(type: string, days: number, limit: number): Promise<{ id: string; owner: string; name: string; title: string | null; count: number }[]> {
  const rows = await db
    .select({ repoId: events.repoId, n: count() })
    .from(events)
    .where(and(eq(events.type, type), gte(events.ts, daysAgo(days)), sql`${events.repoId} is not null`))
    .groupBy(events.repoId)
    .orderBy(desc(count()))
    .limit(limit);
  const ids = rows.map((row) => row.repoId).filter((id): id is string => Boolean(id));
  if (ids.length === 0) return [];
  const repoRows = await db.select({ id: repos.id, owner: repos.owner, name: repos.name, title: repos.title }).from(repos).where(inArray(repos.id, ids));
  const byId = new Map(repoRows.map((row) => [row.id, row]));
  return rows.map((row) => {
    const repo = row.repoId ? byId.get(row.repoId) : undefined;
    return { id: row.repoId ?? "", owner: repo?.owner ?? "?", name: repo?.name ?? "?", title: repo?.title ?? null, count: row.n };
  });
}

async function getReferrers(days: number, limit: number): Promise<{ referrer: string; count: number }[]> {
  const rows = await db
    .select({ referrer: events.referrer, n: count() })
    .from(events)
    .where(and(gte(events.ts, daysAgo(days)), sql`${events.referrer} is not null`))
    .groupBy(events.referrer)
    .orderBy(desc(count()))
    .limit(limit);
  return rows.map((row) => ({ referrer: row.referrer ?? "", count: row.n }));
}

async function getFailedJobs24h(): Promise<number> {
  const sqlClient = getSql();
  const rows = await sqlClient.unsafe(
    "select count(*)::int as n from pgboss.job where state = " + String.fromCharCode(39) + "failed" + String.fromCharCode(39) + " and created_on >= now() - interval " + String.fromCharCode(39) + "24 hours" + String.fromCharCode(39),
  ) as { n: number }[];
  return rows[0]?.n ?? 0;
}

async function getAiSpend(since: Date): Promise<number> {
  const rows = await db
    .select({ total: sql<number>`coalesce(sum(${aiUsage.costUsd}), 0)` })
    .from(aiUsage)
    .where(gte(aiUsage.ts, since));
  return Number(rows[0]?.total ?? 0);
}

export async function getDashboard() {
  const [
    visitors7,
    visitors30,
    signups7,
    signups30,
    saves7,
    saves30,
    shares7,
    shares30,
    plays7,
    plays30,
    completes7,
    completes30,
    requests7,
    requests30,
    dailyPlays,
    dailySignups,
    topPlays,
    topSaves,
    referrers,
    statusCounts,
    awaitingReview,
    lastIngestRun,
    queueStats,
    failed24h,
    aiSpendToday,
    aiSpend30d,
    mediaUsed,
  ] = await Promise.all([
    distinctVisitors(daysAgo(7)),
    distinctVisitors(daysAgo(30)),
    countUsers(daysAgo(7)),
    countUsers(daysAgo(30)),
    countEvents("save", daysAgo(7)),
    countEvents("save", daysAgo(30)),
    countEvents("share", daysAgo(7)),
    countEvents("share", daysAgo(30)),
    countEvents("play", daysAgo(7)),
    countEvents("play", daysAgo(30)),
    countEvents("play_complete", daysAgo(7)),
    countEvents("play_complete", daysAgo(30)),
    countRequests(daysAgo(7)),
    countRequests(daysAgo(30)),
    getDailyPlays(30),
    getDailySignups(30),
    getTopRepos("play", 30, 10),
    getTopRepos("save", 30, 10),
    getReferrers(30, 10),
    countReposByStatus(),
    db.select({ n: count() }).from(videos).where(eq(videos.status, "ready")).then((r) => r[0]?.n ?? 0),
    db.select().from(ingestRuns).orderBy(desc(ingestRuns.startedAt)).limit(1),
    jobQueueStats().catch(() => []),
    getFailedJobs24h(),
    getAiSpend(daysAgo(1)),
    getAiSpend(daysAgo(30)),
    mediaBytes(),
  ]);

  return {
    kpis: {
      visitors7,
      visitors30,
      signups7,
      signups30,
      saves7,
      saves30,
      shares7,
      shares30,
      plays7,
      plays30,
      completionRate7: plays7 > 0 ? Math.round((completes7 / plays7) * 100) : 0,
      completionRate30: plays30 > 0 ? Math.round((completes30 / plays30) * 100) : 0,
      requests7,
      requests30,
    },
    charts: { dailyPlays, dailySignups },
    top: { byPlays: topPlays, bySaves: topSaves, referrers },
    health: {
      lastIngestRun: lastIngestRun[0] ?? null,
      queueDepth: queueStats.reduce((sum, q) => sum + q.queued + q.active, 0),
      failedJobs24h: failed24h,
      githubQuota: lastIngestRun[0]?.rateLimitRemaining ?? null,
      aiSpendToday: aiSpendToday,
      aiSpend30d: aiSpend30d,
      mediaBytes: mediaUsed,
      candidateBacklog: statusCounts.candidate + statusCounts.snoozed,
      videosAwaitingReview: awaitingReview,
    },
  };
}