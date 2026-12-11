import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { contentPipeline, repos, videos } from "@/server/db/schema";
import { VIDEO_KEYS } from "@/lib/constants";
import type { PipelineScript } from "@/lib/validators/pipeline";
import { sendJob } from "@/server/jobs/queue";
import { generateScript } from "@/server/ai/script";
import { hasElevenLabsKey, synthesizeVoice } from "@/server/ai/elevenlabs";
import { env } from "@/lib/env";
import { renderScriptReel } from "@/server/media/reel";
import { uploadStream } from "@/server/media/storage";
import { publishVideoTransaction } from "@/server/services/admin/videos-admin";
import { adminAudit, type AdminActor, type AdminMeta } from "@/server/services/admin/shared";
import { withAudit } from "@/server/services/audit";
import { badRequest, notFound, unprocessable } from "@/server/api/errors";

/**
 * Content pipeline: an approved repo becomes a script, then a video, then a
 * published reel. Every transition is recorded in `content_pipeline` and the
 * expensive steps (model call, render) run as jobs so a slow render never
 * blocks an admin request.
 */

export type PipelineRow = {
  id: string;
  repoId: string;
  stage: string;
  script: PipelineScript | null;
  scriptComment: string | null;
  videoId: string | null;
  videoComment: string | null;
  attempts: number;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
  owner: string;
  name: string;
  description: string | null;
  stars: number;
  forks: number;
  topics: string[];
  videoStatus: string | null;
};

const columns = {
  id: contentPipeline.id,
  repoId: contentPipeline.repoId,
  stage: contentPipeline.stage,
  script: contentPipeline.script,
  scriptComment: contentPipeline.scriptComment,
  videoId: contentPipeline.videoId,
  videoComment: contentPipeline.videoComment,
  attempts: contentPipeline.attempts,
  error: contentPipeline.error,
  createdAt: contentPipeline.createdAt,
  updatedAt: contentPipeline.updatedAt,
  owner: repos.owner,
  name: repos.name,
  description: repos.description,
  stars: repos.stars,
  forks: repos.forks,
  topics: repos.topics,
  videoStatus: videos.status,
};

export async function listPipeline(limit = 100): Promise<PipelineRow[]> {
  return db
    .select(columns)
    .from(contentPipeline)
    .innerJoin(repos, eq(contentPipeline.repoId, repos.id))
    .leftJoin(videos, eq(contentPipeline.videoId, videos.id))
    .orderBy(desc(contentPipeline.updatedAt))
    .limit(Math.min(Math.max(limit, 1), 200));
}

export async function getPipeline(id: string): Promise<PipelineRow | null> {
  const rows = await db
    .select(columns)
    .from(contentPipeline)
    .innerJoin(repos, eq(contentPipeline.repoId, repos.id))
    .leftJoin(videos, eq(contentPipeline.videoId, videos.id))
    .where(eq(contentPipeline.id, id))
    .limit(1);
  return rows[0] ?? null;
}

async function loadItem(id: string) {
  const rows = await db.select().from(contentPipeline).where(eq(contentPipeline.id, id)).limit(1);
  const item = rows[0];
  if (!item) throw notFound();
  const repoRows = await db.select().from(repos).where(eq(repos.id, item.repoId)).limit(1);
  const repo = repoRows[0];
  if (!repo) throw notFound();
  return { item, repo };
}

/** Create the pipeline row for an approved repo and ask for a first script. */
export async function startPipeline(repoId: string): Promise<{ id: string }> {
  const rows = await db
    .insert(contentPipeline)
    .values({ repoId, stage: "script_review" })
    .onConflictDoUpdate({
      target: contentPipeline.repoId,
      set: { stage: "script_review", error: null, scriptComment: null, updatedAt: new Date() },
    })
    .returning({ id: contentPipeline.id });

  const id = rows[0]?.id;
  if (!id) throw badRequest("Could not create the pipeline item.");

  await sendJob("pipeline.script", { pipelineId: id });
  return { id };
}

/** The channel's script format, when one has been dropped in. */
async function readScriptFormat(): Promise<string | null> {
  try {
    const text = await readFile(join(process.cwd(), "marketing/formats/current.md"), "utf8");
    return text.trim() || null;
  } catch {
    return null;
  }
}

/** Job body: generate the script and move the item into review. */
export async function runScriptGeneration(pipelineId: string): Promise<void> {
  const { item, repo } = await loadItem(pipelineId);
  try {
    const script = await generateScript({
      repoId: repo.id,
      owner: repo.owner,
      name: repo.name,
      description: repo.description,
      topics: repo.topics,
      stars: repo.stars,
      forks: repo.forks,
      summary: repo.summary,
      comment: item.scriptComment,
      format: await readScriptFormat(),
    });
    await db
      .update(contentPipeline)
      .set({
        script,
        stage: "script_review",
        error: null,
        attempts: item.attempts + 1,
        updatedAt: new Date(),
      })
      .where(eq(contentPipeline.id, pipelineId));
  } catch (error) {
    await db
      .update(contentPipeline)
      .set({
        stage: "failed",
        error: error instanceof Error ? error.message : String(error),
        attempts: item.attempts + 1,
        updatedAt: new Date(),
      })
      .where(eq(contentPipeline.id, pipelineId));
    throw error;
  }
}

export async function approveScript(id: string, actor: AdminActor, meta: AdminMeta): Promise<void> {
  const { item } = await loadItem(id);
  if (item.stage !== "script_review" && item.stage !== "script_changes") {
    throw badRequest("This script is not waiting for review.");
  }
  if (!item.script) throw badRequest("There is no script to approve yet.");

  await withAudit(
    { ...adminAudit(actor, meta, "pipeline.script_approve", "pipeline", id), after: { stage: "video_pending" } },
    async () => {
      await db
        .update(contentPipeline)
        .set({ stage: "video_pending", scriptApprovedAt: new Date(), error: null, updatedAt: new Date() })
        .where(eq(contentPipeline.id, id));
    },
  );
  await sendJob("pipeline.render", { pipelineId: id });
}

export async function requestScriptChanges(
  id: string,
  actor: AdminActor,
  meta: AdminMeta,
  comment: string,
): Promise<void> {
  if (!comment.trim()) throw badRequest("Add a comment so the rewrite knows what to change.");
  const { item } = await loadItem(id);
  if (item.stage !== "script_review" && item.stage !== "script_changes") {
    throw badRequest("This script is not waiting for review.");
  }

  await withAudit(
    { ...adminAudit(actor, meta, "pipeline.script_changes", "pipeline", id), after: { stage: "script_changes" } },
    async () => {
      await db
        .update(contentPipeline)
        .set({ stage: "script_changes", scriptComment: comment.trim(), error: null, updatedAt: new Date() })
        .where(eq(contentPipeline.id, id));
    },
  );
  await sendJob("pipeline.script", { pipelineId: id });
}

/** Job body: render the script to an MP4 and register it as a draft video. */
export async function runVideoRender(pipelineId: string): Promise<void> {
  const { item, repo } = await loadItem(pipelineId);
  if (!item.script) throw badRequest("There is no approved script to render.");

  try {
    await db
      .update(contentPipeline)
      .set({ stage: "video_pending", error: null, updatedAt: new Date() })
      .where(eq(contentPipeline.id, pipelineId));

    // Voice is optional: without a key or a chosen voice the reel still
    // renders, and the video row records that it shipped silent.
    const voiceId = env().ELEVENLABS_VOICE_ID_MAIN;
    const voice = hasElevenLabsKey() && voiceId ? await synthesizeVoice(item.script.voiceover) : null;

    const rendered = await renderScriptReel({
      script: item.script,
      repoSlug: `${repo.owner}/${repo.name}`,
      stars: repo.stars,
      forks: repo.forks,
      voice,
    });

    const videoId = randomUUID();
    const versionRows = await db
      .select({ max: sql<number | null>`max(${videos.version})` })
      .from(videos)
      .where(eq(videos.repoId, repo.id));
    const version = (Number(versionRows[0]?.max ?? 0) || 0) + 1;
    const originalKey = VIDEO_KEYS.original(videoId, "mp4");

    await uploadStream(originalKey, rendered, "video/mp4", rendered.byteLength);
    await db.insert(videos).values({
      id: videoId,
      repoId: repo.id,
      version,
      status: "uploaded",
      source: "pipeline",
      originalKey,
      sizeBytes: rendered.byteLength,
      hookText: item.script.hook,
      durationMs: Math.round(item.script.durationSeconds * 1000),
      warnings: voice ? [] : ["silent_no_voice"],
    });
    await sendJob("media.process", { videoId });

    await db
      .update(contentPipeline)
      .set({ stage: "video_review", videoId, error: null, updatedAt: new Date() })
      .where(eq(contentPipeline.id, pipelineId));
  } catch (error) {
    await db
      .update(contentPipeline)
      .set({
        stage: "failed",
        error: error instanceof Error ? error.message : String(error),
        updatedAt: new Date(),
      })
      .where(eq(contentPipeline.id, pipelineId));
    throw error;
  }
}

export async function approveVideo(id: string, actor: AdminActor, meta: AdminMeta): Promise<void> {
  const { item } = await loadItem(id);
  if (item.stage !== "video_review" && item.stage !== "video_changes") {
    throw badRequest("This video is not waiting for review.");
  }
  if (!item.videoId) throw badRequest("There is no rendered video yet.");

  const videoRows = await db.select({ status: videos.status }).from(videos).where(eq(videos.id, item.videoId)).limit(1);
  const status = videoRows[0]?.status;
  if (!status) throw notFound();
  if (status === "processing" || status === "uploaded") {
    throw unprocessable("The video is still transcoding. Try again once its renditions are ready.");
  }
  if (status === "failed") throw unprocessable("The video failed to transcode. Re-render before approving.");

  await publishVideoTransaction(item.videoId, actor, meta);
  await db
    .update(contentPipeline)
    .set({ stage: "published", videoApprovedAt: new Date(), error: null, updatedAt: new Date() })
    .where(eq(contentPipeline.id, id));
}

export async function requestVideoChanges(
  id: string,
  actor: AdminActor,
  meta: AdminMeta,
  comment: string,
): Promise<void> {
  if (!comment.trim()) throw badRequest("Add a comment so the next render knows what to change.");
  const { item } = await loadItem(id);
  if (item.stage !== "video_review" && item.stage !== "video_changes") {
    throw badRequest("This video is not waiting for review.");
  }

  await withAudit(
    { ...adminAudit(actor, meta, "pipeline.video_changes", "pipeline", id), after: { stage: "video_changes" } },
    async () => {
      await db
        .update(contentPipeline)
        .set({ stage: "video_changes", videoComment: comment.trim(), error: null, updatedAt: new Date() })
        .where(eq(contentPipeline.id, id));
    },
  );
  await sendJob("pipeline.render", { pipelineId: id });
}

/** Retry a failed item at whichever stage it failed. */
export async function retryPipeline(id: string): Promise<void> {
  const { item } = await loadItem(id);
  if (item.stage !== "failed") throw badRequest("Only failed items can be retried.");

  const videoStage = item.scriptApprovedAt !== null;
  await db
    .update(contentPipeline)
    .set({ stage: videoStage ? "video_pending" : "script_review", error: null, updatedAt: new Date() })
    .where(eq(contentPipeline.id, id));
  await sendJob(videoStage ? "pipeline.render" : "pipeline.script", { pipelineId: id });
}

/** Requeue every failed item at the stage it failed. Used after a config fix. */
export async function retryAllFailed(): Promise<{ retried: number }> {
  const rows = await db
    .select({ id: contentPipeline.id })
    .from(contentPipeline)
    .where(eq(contentPipeline.stage, "failed"));

  for (const row of rows) {
    const { item } = await loadItem(row.id);
    const videoStage = item.scriptApprovedAt !== null;
    await db
      .update(contentPipeline)
      .set({ stage: videoStage ? "video_pending" : "script_review", error: null, updatedAt: new Date() })
      .where(eq(contentPipeline.id, row.id));
    await sendJob(videoStage ? "pipeline.render" : "pipeline.script", { pipelineId: row.id });
  }

  return { retried: rows.length };
}
