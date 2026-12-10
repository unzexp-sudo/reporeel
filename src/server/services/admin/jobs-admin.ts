import { count, desc, sql } from "drizzle-orm";
import { db, getSql } from "@/server/db";
import { aiUsage, ingestRuns } from "@/server/db/schema";
import { withAudit } from "@/server/services/audit";
import {
  getBoss,
  JOB_DEFAULTS,
  JOB_DESCRIPTIONS,
  JOB_NAMES,
  JOB_SCHEDULES,
  jobQueueStats,
  sendJob,
  type JobName,
} from "@/server/jobs/queue";
import { getSetting, setSetting } from "@/server/services/settings";
import { badRequest } from "@/server/api/errors";
import { adminAudit, type AdminActor, type AdminMeta } from "@/server/services/admin/shared";

/** Jobs monitor + operations (spec section 12.3/13). */

export type JobOverview = {
  name: string;
  description: string;
  schedule: string | null;
  singleton: boolean;
  retryLimit: number;
  queued: number;
  active: number;
  failed: number;
};

export type RecentRun = {
  id: string;
  name: string;
  state: string;
  retryCount: number;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
};

export async function getJobsOverview(): Promise<{ jobs: JobOverview[]; recentRuns: RecentRun[] }> {
  const [stats, recent] = await Promise.all([
    jobQueueStats().catch(() => []),
    getRecentRuns(),
  ]);
  const byName = new Map(stats.map((row) => [row.name, row]));
  const jobs: JobOverview[] = JOB_NAMES.map((name) => {
    const queue = byName.get(name);
    const defaults = JOB_DEFAULTS[name];
    return {
      name,
      description: JOB_DESCRIPTIONS[name],
      schedule: JOB_SCHEDULES[name] ?? null,
      singleton: defaults.singleton,
      retryLimit: defaults.retryLimit,
      queued: queue?.queued ?? 0,
      active: queue?.active ?? 0,
      failed: queue?.failed ?? 0,
    };
  });
  return { jobs, recentRuns: recent };
}

async function getRecentRuns(): Promise<RecentRun[]> {
  const sqlClient = getSql();
  try {
    const rows = (await sqlClient.unsafe(
      "select id, name, state, retrycount, created_on, started_on, completed_on from pgboss.job order by created_on desc limit 100",
    )) as { id: string; name: string; state: string; retrycount: number; created_on: Date; started_on: Date | null; completed_on: Date | null }[];
    return rows.map((row) => ({
      id: String(row.id),
      name: row.name,
      state: row.state,
      retryCount: Number(row.retrycount ?? 0),
      createdAt: row.created_on?.toISOString() ?? "",
      startedAt: row.started_on?.toISOString() ?? null,
      completedAt: row.completed_on?.toISOString() ?? null,
    }));
  } catch {
    return [];
  }
}

export async function runJobNow(actor: AdminActor, meta: AdminMeta, name: string): Promise<void> {
  if (!(JOB_NAMES as readonly string[]).includes(name)) throw badRequest("Unknown job name.");
  await withAudit(
    { ...adminAudit(actor, meta, "job.run", "job", name) },
    async () => {
      await sendJob(name as JobName, {});
    },
  );
}

export async function retryJob(actor: AdminActor, meta: AdminMeta, name: string, jobId: string): Promise<void> {
  await withAudit(
    { ...adminAudit(actor, meta, "job.retry", "job", jobId) },
    async () => {
      await (await getBoss()).retry(name, jobId);
    },
  );
}

export async function cancelJob(actor: AdminActor, meta: AdminMeta, name: string, jobId: string): Promise<void> {
  await withAudit(
    { ...adminAudit(actor, meta, "job.cancel", "job", jobId) },
    async () => {
      await (await getBoss()).cancel(name, jobId);
    },
  );
}

export async function listIngestRuns(limit = 100): Promise<typeof ingestRuns.$inferSelect[]> {
  return db.select().from(ingestRuns).orderBy(desc(ingestRuns.startedAt)).limit(limit);
}

export async function listAiUsage(): Promise<{ byJobModel: { job: string; model: string; calls: number; inputTokens: number; outputTokens: number; costUsd: number }[]; daily: { day: string; costUsd: number }[] }> {
  const [byJobModel, daily] = await Promise.all([
    db
      .select({
        job: aiUsage.job,
        model: aiUsage.model,
        calls: count(),
        inputTokens: sql<number>`coalesce(sum(${aiUsage.inputTokens}), 0)`,
        outputTokens: sql<number>`coalesce(sum(${aiUsage.outputTokens}), 0)`,
        costUsd: sql<number>`coalesce(sum(${aiUsage.costUsd}), 0)`,
      })
      .from(aiUsage)
      .groupBy(aiUsage.job, aiUsage.model)
      .orderBy(desc(sql`sum(${aiUsage.costUsd})`))
      .limit(100),
    getDailyAiCost(30),
  ]);
  return { byJobModel, daily };
}

async function getDailyAiCost(days: number): Promise<{ day: string; costUsd: number }[]> {
  const sqlClient = getSql();
  try {
    return (await sqlClient.unsafe(
      "select to_char(d.day, " + String.fromCharCode(39) + "YYYY-MM-DD" + String.fromCharCode(39) + ") as day, coalesce(sum(a.cost_usd), 0)::float8 as " + String.fromCharCode(34) + "costUsd" + String.fromCharCode(34) + " " +
      "from generate_series(now() - interval " + String.fromCharCode(39) + (days - 1) + " days" + String.fromCharCode(39) + ", now(), interval " + String.fromCharCode(39) + "1 day" + String.fromCharCode(39) + ") as d(day) " +
      "left join ai_usage a on a.ts >= d.day and a.ts < d.day + interval " + String.fromCharCode(39) + "1 day" + String.fromCharCode(39) + " " +
      "group by d.day order by d.day",
    )) as { day: string; costUsd: number }[];
  } catch {
    return [];
  }
}

export async function getAiPause(): Promise<boolean> {
  return getSetting("ai_pause", false);
}

export async function setAiPause(actor: AdminActor, meta: AdminMeta, paused: boolean): Promise<boolean> {
  await withAudit(
    { ...adminAudit(actor, meta, "jobs.ai_pause", "site_settings", "ai_pause"), after: { paused } },
    async () => {
      await setSetting("ai_pause", paused, actor.user.id);
    },
  );
  return paused;
}