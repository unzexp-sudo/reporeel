import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db";
import { repos, videos } from "@/server/db/schema";
import type { NewVideo, Video } from "@/server/db/schema";
import { runFfprobe } from "@/server/media/ffmpeg";
import { producePosters, produceRenditions, uploadRenditions } from "@/server/media/renditions";
import { getObjectBytes } from "@/server/media/storage";
import { sendJob } from "@/server/jobs/queue";
import { sendAlert } from "@/server/jobs/alerts";

/**
 * Video service and the media.process / media.poster bodies (spec section 10).
 * Rendition recipes live in media/renditions.ts; this module owns the database
 * row lifecycle and the download/probe/validate/upload choreography.
 */

export async function getVideo(id: string): Promise<Video | null> {
  const rows = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getCurrentVideo(repoId: string): Promise<Video | null> {
  const rows = await db
    .select()
    .from(videos)
    .where(and(eq(videos.repoId, repoId), eq(videos.isCurrent, true)))
    .limit(1);
  return rows[0] ?? null;
}

/** Create the next video version for a repo and enqueue media.process. */
export async function createVideoForRepo(
  repoId: string,
  options: { source?: "manual" | "pipeline"; uploadedBy?: string | null; originalKey?: string | null; publishAt?: Date | null },
): Promise<{ id: string; version: number }> {
  const existing = await db.select({ version: videos.version }).from(videos).where(eq(videos.repoId, repoId));
  const version = existing.reduce((max, row) => Math.max(max, row.version), 0) + 1;
  const [inserted] = await db
    .insert(videos)
    .values({
      repoId,
      version,
      status: "uploaded",
      source: options.source ?? "manual",
      uploadedBy: options.uploadedBy ?? null,
      originalKey: options.originalKey ?? null,
      publishAt: options.publishAt ?? null,
    })
    .returning({ id: videos.id });
  await sendJob("media.process", { videoId: inserted!.id });
  return { id: inserted!.id, version };
}

async function markFailed(videoId: string, message: string): Promise<void> {
  await db.update(videos).set({ status: "failed", error: message, updatedAt: new Date() }).where(eq(videos.id, videoId));
  await sendAlert("media.process failed", { videoId, error: message.slice(0, 500) });
}

/** media.process handler body: download, probe, validate, transcode, upload. */
export async function processVideo(videoId: string): Promise<void> {
  const videoRows = await db.select().from(videos).where(eq(videos.id, videoId)).limit(1);
  const video = videoRows[0];
  if (!video) return;
  if (!video.originalKey) {
    await markFailed(videoId, "missing original_key");
    return;
  }

  await db.update(videos).set({ status: "processing", error: null, updatedAt: new Date() }).where(eq(videos.id, videoId));

  const workDir = await mkdtemp(join(tmpdir(), "reporeel-"));
  try {
    const bytes = await getObjectBytes(video.originalKey);
    const ext = (video.originalKey.split(".").pop() ?? "mp4").toLowerCase();
    const inputPath = join(workDir, "original." + ext);
    await writeFile(inputPath, bytes);

    const probe = await runFfprobe(inputPath);
    const warnings: string[] = [];
    if (!probe.hasVideo) throw new Error("no video stream");
    if (probe.durationMs < 3000) throw new Error("duration under 3 seconds");
    if (probe.durationMs > 60_000) throw new Error("duration over 60 seconds");
    if (probe.durationMs > 35_000) warnings.push("duration over 35 seconds");
    const targetAspect = 9 / 16;
    if (probe.aspectRatio > 0 && Math.abs(probe.aspectRatio - targetAspect) / targetAspect > 0.05) {
      warnings.push("aspect ratio more than 5% off 9:16 (letterboxed)");
    }

    const { renditions, warnings: renditionWarnings } = await produceRenditions(inputPath, workDir, {
      videoId,
      posterTimeMs: video.posterTimeMs,
      width: probe.width || 720,
      height: probe.height || 1280,
    });
    await uploadRenditions(renditions);

    const update: Partial<NewVideo> = {
      status: "ready",
      durationMs: probe.durationMs,
      width: probe.width || 720,
      height: probe.height || 1280,
      warnings: [...warnings, ...renditionWarnings],
      error: null,
      updatedAt: new Date(),
    };
    for (const rendition of renditions) {
      if (rendition.kind === "play720") update.play720Key = rendition.key;
      else if (rendition.kind === "play480") update.play480Key = rendition.key;
      else if (rendition.kind === "preview") update.previewKey = rendition.key;
      else if (rendition.kind === "poster") update.posterKey = rendition.key;
      else if (rendition.kind === "posterSm") update.posterSmKey = rendition.key;
      else if (rendition.kind === "download") update.downloadKey = rendition.key;
    }
    update.sizeBytes = renditions.find((rendition) => rendition.kind === "play720")?.sizeBytes ?? probe.sizeBytes;

    await db.update(videos).set(update).where(eq(videos.id, videoId));
  } catch (error) {
    await markFailed(videoId, error instanceof Error ? error.message : String(error));
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

/** media.poster handler body: regenerate the poster at a chosen timestamp. */
export async function processPoster(videoId: string, posterTimeMs: number): Promise<void> {
  const videoRows = await db.select().from(videos).where(eq(videos.id, videoId)).limit(1);
  const video = videoRows[0];
  if (!video) return;
  if (!video.originalKey) return;

  const workDir = await mkdtemp(join(tmpdir(), "reporeel-poster-"));
  try {
    const bytes = await getObjectBytes(video.originalKey);
    const inputPath = join(workDir, "original.mp4");
    await writeFile(inputPath, bytes);

    const posters = await producePosters(inputPath, workDir, videoId, posterTimeMs);
    await uploadRenditions(posters);

    const update: Partial<NewVideo> = { posterTimeMs, updatedAt: new Date() };
    for (const poster of posters) {
      if (poster.kind === "poster") update.posterKey = poster.key;
      else if (poster.kind === "posterSm") update.posterSmKey = poster.key;
    }
    await db.update(videos).set(update).where(eq(videos.id, videoId));
  } catch (error) {
    await sendAlert("media.poster failed", { videoId, error: error instanceof Error ? error.message : String(error) });
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
