import type { PgBoss } from "pg-boss";
import { env } from "@/lib/env";
import { JOB_NAMES, type JobName } from "@/server/jobs/queue";
import { runIngest, ingestManual } from "@/server/services/ingest";
import { processPoster, processVideo } from "@/server/services/videos";
import { publishDueVideos } from "@/server/services/publish";
import { recomputeTrendingScores } from "@/server/services/trending";
import { rollupEvents } from "@/server/services/stats";
import {
  alertsDigest,
  autocloseRequests,
  backupPgDump,
  checkLinks,
  detectSpikes,
  healthCheck,
  pruneEvents,
  snapshotStars,
  sweepOrphans,
  syncRepos,
  unsnoozeCandidates,
} from "@/server/jobs/maintenance";
import { alertJobFailure } from "@/server/jobs/alerts";
import { runScriptGeneration, runVideoRender } from "@/server/services/admin/pipeline";

/**
 * Job handler registry (spec section 13). Every handler is idempotent, runs
 * through a wrapper that alerts on failure and rethrows so pg-boss applies its
 * retry policy, and the map is exhaustive over JOB_NAMES.
 */
export type JobHandlerContext = {
  boss: PgBoss;
  name: string;
  log: (message: string, data?: Record<string, unknown>) => void;
};

export type JobHandler = (
  jobs: { id: string; data: unknown; retryCount: number }[],
  context: JobHandlerContext,
) => Promise<void>;

/** Wrap a single-job body with structured logging and a failure alert. */
function defineHandler(fn: (data: unknown) => Promise<void>): JobHandler {
  return async (jobs, context) => {
    for (const job of jobs) {
      context.log("job start", { id: job.id, retryCount: job.retryCount });
      try {
        await fn(job.data);
        context.log("job done", { id: job.id });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        context.log("job failed", { id: job.id, error: message });
        await alertJobFailure(context.name, error);
        throw error;
      }
    }
  };
}

type VideoJob = { videoId?: string };
type PosterJob = { videoId?: string; posterTimeMs?: number };
type ManualJob = { urls?: string[] };
type PipelineJob = { pipelineId?: string };

export const jobHandlers: Record<JobName, JobHandler> = {
  "ingest.run": defineHandler(async () => {
    await runIngest();
  }),
  "ingest.manual": defineHandler(async (data) => {
    const payload = data as ManualJob;
    await ingestManual(payload.urls ?? []);
  }),
  "repos.sync": defineHandler(async () => {
    await syncRepos();
  }),
  "stars.snapshot": defineHandler(async () => {
    await snapshotStars();
  }),
  "trending.recompute": defineHandler(async () => {
    await recomputeTrendingScores();
  }),
  "stats.rollup": defineHandler(async () => {
    await rollupEvents();
  }),
  "events.prune": defineHandler(async () => {
    await pruneEvents();
  }),
  "repos.health": defineHandler(async () => {
    await healthCheck();
  }),
  "spike.detect": defineHandler(async () => {
    await detectSpikes();
  }),
  "media.process": defineHandler(async (data) => {
    const payload = data as VideoJob;
    if (payload.videoId) await processVideo(payload.videoId);
  }),
  "media.poster": defineHandler(async (data) => {
    const payload = data as PosterJob;
    if (payload.videoId) await processPoster(payload.videoId, payload.posterTimeMs ?? 1000);
  }),
  "pipeline.script": defineHandler(async (data) => {
    const payload = data as PipelineJob;
    if (payload.pipelineId) await runScriptGeneration(payload.pipelineId);
  }),
  "pipeline.render": defineHandler(async (data) => {
    const payload = data as PipelineJob;
    if (payload.pipelineId) await runVideoRender(payload.pipelineId);
  }),
  "videos.publish_due": defineHandler(async () => {
    await publishDueVideos();
  }),
  "requests.autoclose": defineHandler(async () => {
    await autocloseRequests();
  }),
  "candidates.unsnooze": defineHandler(async () => {
    await unsnoozeCandidates();
  }),
  "links.check": defineHandler(async () => {
    await checkLinks();
  }),
  "media.orphan_sweep": defineHandler(async () => {
    await sweepOrphans();
  }),
  "backup.pgdump": defineHandler(async () => {
    await backupPgDump();
  }),
  "alerts.digest": defineHandler(async () => {
    await alertsDigest();
  }),
};

/**
 * How many jobs of one name may run at once. Each registered worker is an
 * independent poller, so N workers mean N overlapping jobs. Renders are capped
 * low on purpose: each one launches headless Chrome, and a small container will
 * run out of memory long before it runs out of CPU.
 */
function concurrencyFor(name: JobName): number {
  if (name === "pipeline.render") return Math.max(1, env().PIPELINE_RENDER_CONCURRENCY);
  if (name === "pipeline.script") return Math.max(1, env().PIPELINE_SCRIPT_CONCURRENCY);
  return 1;
}

export async function registerAllHandlers(boss: PgBoss): Promise<void> {
  for (const name of JOB_NAMES) {
    const handler = jobHandlers[name];
    const workers = concurrencyFor(name);
    for (let index = 0; index < workers; index += 1) {
      await boss.work(name, async (jobs) => {
        const context: JobHandlerContext = {
          boss,
          name,
          log: (message, data) => console.log(JSON.stringify({ job: name, worker: index, message, ...data })),
        };
        await handler(
          jobs.map((job) => ({ id: job.id, data: job.data, retryCount: job.retryCount })),
          context,
        );
      });
    }
  }
}
