import { PgBoss } from "pg-boss";
import { env } from "@/lib/env";

/**
 * pg-boss transport (spec section 13). Queue names, defaults and schedules live
 * here; handlers live in ./handlers.ts and are registered by worker/index.ts.
 */

export const JOB_NAMES = [
  "ingest.run",
  "ingest.manual",
  "repos.sync",
  "stars.snapshot",
  "trending.recompute",
  "stats.rollup",
  "events.prune",
  "repos.health",
  "spike.detect",
  "media.process",
  "media.poster",
  "pipeline.script",
  "pipeline.render",
  "videos.publish_due",
  "requests.autoclose",
  "candidates.unsnooze",
  "links.check",
  "media.orphan_sweep",
  "backup.pgdump",
  "alerts.digest",
] as const;

export type JobName = (typeof JOB_NAMES)[number];

export const JOB_DESCRIPTIONS: Record<JobName, string> = {
  "ingest.run": "Find, enrich and score new candidate repos from GitHub and curated sources",
  "ingest.manual": "Enrich and classify specific repo URLs",
  "repos.sync": "Refresh stars, metadata and renames for approved and published repos",
  "stars.snapshot": "Record daily star snapshots and star deltas",
  "trending.recompute": "Recompute the trending score for published repos",
  "stats.rollup": "Aggregate raw events into repo_stats_daily",
  "events.prune": "Delete raw events older than 90 days",
  "repos.health": "Flag archived, stale and license-changed repos",
  "spike.detect": "Alert on unusual star growth",
  "media.process": "Transcode an uploaded video into every rendition",
  "media.poster": "Regenerate the poster frame at a chosen timestamp",
  "pipeline.script": "Write a 30–40s script for an approved repo awaiting review",
  "pipeline.render": "Render an approved script to a vertical video awaiting review",
  "videos.publish_due": "Publish scheduled videos whose time has arrived",
  "requests.autoclose": "Close requests whose repo now has a published video",
  "candidates.unsnooze": "Return snoozed candidates to the queue when due",
  "links.check": "HEAD-check homepage and demo links",
  "media.orphan_sweep": "Delete unreferenced media objects older than 7 days",
  "backup.pgdump": "Dump the database and upload it to the backups bucket",
  "alerts.digest": "Post the daily digest to the alert webhook",
};

export type JobDefinition = {
  retryLimit: number;
  retryDelay: number;
  retryBackoff: boolean;
  expireInSeconds: number;
  /** Only one job of this name may run at a time (spec section 13). */
  singleton: boolean;
};

export const JOB_DEFAULTS: Record<JobName, JobDefinition> = Object.fromEntries(
  JOB_NAMES.map((name) => [
    name,
    {
      retryLimit: name === "ingest.run" ? 3 : 2,
      retryDelay: 30,
      retryBackoff: true,
      expireInSeconds: name === "media.process" || name === "pipeline.render" ? 60 * 30 : 60 * 60,
      // Seeding a catalog means many pipeline jobs at once. A `singleton` queue
      // policy rejects a second queued job outright, so these three are
      // `standard`: every job is stored, and the worker's per-queue concurrency
      // decides how many run together.
      singleton: name !== "pipeline.script" && name !== "pipeline.render" && name !== "media.process",
    },
  ]),
) as Record<JobName, JobDefinition>;

/** Cron schedules in UTC (spec section 13). */
export const JOB_SCHEDULES: Partial<Record<JobName, string>> = {
  "ingest.run": "0 3 * * *",
  "repos.sync": "0 */6 * * *",
  "stars.snapshot": "10 0 * * *",
  "trending.recompute": "0 * * * *",
  "stats.rollup": "20 * * * *",
  "events.prune": "30 2 * * *",
  "repos.health": "0 4 * * *",
  "spike.detect": "40 * * * *",
  "videos.publish_due": "*/5 * * * *",
  "requests.autoclose": "15 * * * *",
  "candidates.unsnooze": "45 * * * *",
  "links.check": "0 5 * * 1",
  "media.orphan_sweep": "0 6 * * 1",
  "backup.pgdump": "0 2 * * *",
  "alerts.digest": "0 1 * * *",
};

let boss: PgBoss | null = null;
let starting: Promise<PgBoss> | null = null;

export async function getBoss(): Promise<PgBoss> {
  if (boss) return boss;
  if (!starting) {
    starting = (async () => {
      const instance = new PgBoss({
        connectionString: env().DATABASE_URL,
        schema: "pgboss",
      });
      instance.on("error", (error) => console.error("[pg-boss]", error));
      await instance.start();
      boss = instance;
      return instance;
    })();
  }
  return starting;
}

/** Send a job, starting the boss on first use (web and worker both may send). */
export async function sendJob<T extends object>(
  name: JobName,
  data: T,
  options?: { startAfter?: number | Date | string; singletonKey?: string; retryLimit?: number },
): Promise<string | null> {
  const instance = await getBoss();
  const defaults = JOB_DEFAULTS[name];
  return instance.send(name, data, {
    retryLimit: options?.retryLimit ?? defaults.retryLimit,
    retryDelay: defaults.retryDelay,
    retryBackoff: defaults.retryBackoff,
    expireInSeconds: defaults.expireInSeconds,
    singletonKey: options?.singletonKey,
    startAfter: options?.startAfter,
  });
}

/** Create every queue and register the cron schedules (idempotent). */
export async function ensureQueuesAndSchedules(instance: PgBoss): Promise<void> {
  for (const name of JOB_NAMES) {
    const defaults = JOB_DEFAULTS[name];
    await instance.createQueue(name, {
      policy: defaults.singleton ? "singleton" : "standard",
      retryLimit: defaults.retryLimit,
      retryDelay: defaults.retryDelay,
      retryBackoff: defaults.retryBackoff,
      expireInSeconds: defaults.expireInSeconds,
    });
  }
  for (const [name, cron] of Object.entries(JOB_SCHEDULES) as [JobName, string][]) {
    await instance.schedule(name, cron, { scheduledBy: "boot" }, { tz: "UTC" });
  }
}

export async function stopBoss(): Promise<void> {
  if (boss) {
    await boss.stop({ graceful: true, timeout: 15_000 });
    boss = null;
    starting = null;
  }
}

/** Read-only queue stats for the admin jobs screen. */
export async function jobQueueStats(): Promise<
  { name: string; queued: number; active: number; failed: number }[]
> {
  const instance = await getBoss();
  const queues = await instance.getQueues(JOB_NAMES as unknown as string[]);
  const stats = await Promise.all(
    queues.map(async (queue) => {
      const result = await instance.getQueueStats(queue.name);
      const row = result[0];
      return {
        name: queue.name,
        queued: Number(row?.queuedCount ?? 0),
        active: Number(row?.activeCount ?? 0),
        failed: Number(row?.failedCount ?? 0),
      };
    }),
  );
  return stats;
}

export type { PgBoss };
