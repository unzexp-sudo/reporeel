import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { repos, videos } from "@/server/db/schema";
import { notFound, unprocessable } from "@/server/api/errors";
import { withAudit } from "@/server/services/audit";
import { normalizeLimit } from "@/lib/cursor";
import { VIDEO_KEYS } from "@/lib/constants";
import { sendJob } from "@/server/jobs/queue";
import { getMediaUrl, getVideoMediaUrls } from "@/server/media/sign";
import { uploadStream } from "@/server/media/storage";
import { adminAudit, nextCursor, type AdminActor, type AdminMeta, type Page } from "@/server/services/admin/shared";
import type { VideoStatus } from "@/lib/constants";

/**
 * Admin video lifecycle (spec section 10/12.3): upload (multipart streaming),
 * bulk import, reprocess, poster, publish/schedule, unpublish, version history
 * and rollback. Publishing performs the publish transaction inline; the ops
 * agent owns src/server/services/publish.ts which will replace this seam.
 */

const VIDEO_EXTENSIONS = ["mp4", "mov", "webm"] as const;

function extensionFor(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  return ext && (VIDEO_EXTENSIONS as readonly string[]).includes(ext) ? ext : "mp4";
}

export type UploadInput = {
  repoId: string;
  filename: string;
  contentType: string;
  size: number;
  body: ReadableStream | Buffer;
};

export type VideoListRow = {
  id: string;
  repoId: string;
  owner: string;
  name: string;
  version: number;
  status: VideoStatus;
  isCurrent: boolean;
  durationMs: number | null;
  sizeBytes: number | null;
  warnings: string[];
  publishAt: Date | null;
  createdAt: Date;
};

export async function listVideos(query: { cursor?: string; limit?: number | string; status?: string; q?: string }): Promise<Page<VideoListRow>> {
  const limit = normalizeLimit(query.limit);
  const conditions = [];
  if (query.status) conditions.push(eq(videos.status, query.status as VideoStatus));
  const term = query.q?.trim();
  if (term) {
    const like = "%" + term.replace(/[%_]/g, "") + "%";
    conditions.push(sql`(${repos.owner} || ${String.fromCharCode(47)} || ${repos.name}) ilike ${like}`);
  }

  const rows = await db
    .select({
      id: videos.id,
      repoId: videos.repoId,
      owner: repos.owner,
      name: repos.name,
      version: videos.version,
      status: videos.status,
      isCurrent: videos.isCurrent,
      durationMs: videos.durationMs,
      sizeBytes: videos.sizeBytes,
      warnings: videos.warnings,
      publishAt: videos.publishAt,
      createdAt: videos.createdAt,
    })
    .from(videos)
    .innerJoin(repos, eq(repos.id, videos.repoId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(videos.createdAt), desc(videos.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return {
    items: page.map((row) => ({ ...row })),
    nextCursor: nextCursor(last, hasMore, last ? last.createdAt.toISOString() : null),
  };
}

export type VideoAdminDetail = {
  video: typeof videos.$inferSelect;
  repo: { id: string; owner: string; name: string; title: string | null; status: string };
  versions: typeof videos.$inferSelect[];
  urls: {
    original: string | null;
    play720: string | null;
    play480: string | null;
    preview: string | null;
    poster: string | null;
    posterSm: string | null;
    download: string | null;
    captions: string | null;
  };
};

export async function getVideoAdmin(id: string): Promise<VideoAdminDetail | null> {
  const rows = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
  const video = rows[0];
  if (!video) return null;

  const [repoRows, versionRows, original, play720, play480, preview, poster, posterSm, download, captions] =
    await Promise.all([
      db
        .select({ id: repos.id, owner: repos.owner, name: repos.name, title: repos.title, status: repos.status })
        .from(repos)
        .where(eq(repos.id, video.repoId))
        .limit(1),
      db.select().from(videos).where(eq(videos.repoId, video.repoId)).orderBy(desc(videos.version)).limit(30),
      getMediaUrl(video.originalKey),
      getMediaUrl(video.play720Key),
      getMediaUrl(video.play480Key),
      getMediaUrl(video.previewKey),
      getMediaUrl(video.posterKey),
      getMediaUrl(video.posterSmKey),
      getMediaUrl(video.downloadKey),
      getMediaUrl(video.captionsKey),
    ]);

  const repo = repoRows[0];
  if (!repo) return null;
  return {
    video,
    repo,
    versions: versionRows,
    urls: { original, play720, play480, preview, poster, posterSm, download, captions },
  };
}

export async function uploadVideo(actor: AdminActor, meta: AdminMeta, input: UploadInput): Promise<{ videoId: string; version: number }> {
  const repoRows = await db.select({ id: repos.id }).from(repos).where(eq(repos.id, input.repoId)).limit(1);
  if (!repoRows[0]) throw notFound();

  const ext = extensionFor(input.filename);
  const videoId = randomUUID();
  const versionRows = await db
    .select({ max: sql<number | null>`max(${videos.version})` })
    .from(videos)
    .where(eq(videos.repoId, input.repoId));
  const version = (Number(versionRows[0]?.max ?? 0) || 0) + 1;
  const originalKey = VIDEO_KEYS.original(videoId, ext);

  await withAudit(
    { ...adminAudit(actor, meta, "video.upload", "video", videoId), after: { repoId: input.repoId, version } },
    async () => {
      await uploadStream(originalKey, input.body, input.contentType, input.size);
      await db.insert(videos).values({
        id: videoId,
        repoId: input.repoId,
        version,
        status: "uploaded",
        source: "manual",
        uploadedBy: actor.user.id,
        originalKey,
        sizeBytes: input.size,
      });
      await sendJob("media.process", { videoId });
    },
  );
  return { videoId, version };
}

export async function bulkImport(
  actor: AdminActor,
  meta: AdminMeta,
  files: { filename: string; contentType: string; size: number; body: ReadableStream | Buffer }[],
): Promise<{ matched: { owner: string; name: string; videoId: string }[]; unmatched: string[] }> {
  const matched: { owner: string; name: string; videoId: string }[] = [];
  const unmatched: string[] = [];

  for (const file of files) {
    const base = file.filename.replace(/\.[^.]+$/, "");
    const parts = base.split("__");
    if (parts.length !== 2) {
      unmatched.push(file.filename);
      continue;
    }
    const [owner, name] = parts as [string, string];
    const repoRows = await db
      .select({ id: repos.id })
      .from(repos)
      .where(sql`lower(${repos.owner}) = lower(${owner}) and lower(${repos.name}) = lower(${name})`)
      .limit(1);
    const repo = repoRows[0];
    if (!repo) {
      unmatched.push(file.filename);
      continue;
    }
    const result = await uploadVideo(actor, meta, { repoId: repo.id, filename: file.filename, contentType: file.contentType, size: file.size, body: file.body });
    matched.push({ owner, name, videoId: result.videoId });
  }

  await withAudit(
    { ...adminAudit(actor, meta, "video.bulk_import", "videos", null), after: { matched: matched.length, unmatched: unmatched.length } },
    async () => undefined,
  );
  return { matched, unmatched };
}

export async function reprocessVideo(actor: AdminActor, meta: AdminMeta, id: string): Promise<void> {
  const video = await getVideoAdmin(id);
  if (!video) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "video.reprocess", "video", id) },
    async () => {
      await db.update(videos).set({ status: "processing", error: null }).where(eq(videos.id, id));
      await sendJob("media.process", { videoId: id });
    },
  );
}

export async function updatePoster(actor: AdminActor, meta: AdminMeta, id: string, posterTimeMs: number): Promise<void> {
  const video = await getVideoAdmin(id);
  if (!video) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "video.poster", "video", id), before: { posterTimeMs: video.video.posterTimeMs }, after: { posterTimeMs } },
    async () => {
      await db.update(videos).set({ posterTimeMs }).where(eq(videos.id, id));
      await sendJob("media.poster", { videoId: id });
    },
  );
}

async function revalidateRepo(repoId: string): Promise<void> {
  const rows = await db.select({ owner: repos.owner, name: repos.name }).from(repos).where(eq(repos.id, repoId)).limit(1);
  const repo = rows[0];
  revalidatePath("/");
  if (repo) {
    revalidatePath("/" + repo.owner + "/" + repo.name);
    revalidatePath("/r/" + repo.owner + "/" + repo.name);
  }
}

/** Canonical publish transaction (spec section 10). Also used by repo.publish. */
export async function publishVideoTransaction(videoId: string, actor: AdminActor, meta: AdminMeta, publishAt?: Date | null): Promise<void> {
  const rows = await db.select().from(videos).where(eq(videos.id, videoId)).limit(1);
  const video = rows[0];
  if (!video) throw notFound();
  if (video.status === "failed") throw unprocessable("A failed video cannot be published.");

  await withAudit(
    {
      ...adminAudit(actor, meta, publishAt ? "video.schedule" : "video.publish", "video", videoId),
      before: { status: video.status },
      after: { status: publishAt ? "ready" : "published", publishAt: publishAt ? publishAt.toISOString() : null },
    },
    async () => {
      if (publishAt) {
        await db.update(videos).set({ publishAt, status: "ready" }).where(eq(videos.id, videoId));
        return;
      }
      await db
        .update(videos)
        .set({ isCurrent: false, status: "archived" })
        .where(and(eq(videos.repoId, video.repoId), eq(videos.isCurrent, true), sql`${videos.id} <> ${videoId}`));
      await db
        .update(videos)
        .set({ status: "published", isCurrent: true, publishedAt: new Date(), publishAt: null })
        .where(eq(videos.id, videoId));
      const repoRows = await db.select({ status: repos.status, publishedAt: repos.publishedAt }).from(repos).where(eq(repos.id, video.repoId)).limit(1);
      const repo = repoRows[0];
      if (repo) {
        await db
          .update(repos)
          .set({ status: "published", publishedAt: repo.status === "published" ? repo.publishedAt : new Date() })
          .where(eq(repos.id, video.repoId));
      }
    },
  );

  if (!publishAt) await revalidateRepo(video.repoId);
}

export async function unpublishVideo(actor: AdminActor, meta: AdminMeta, id: string): Promise<void> {
  const rows = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
  const video = rows[0];
  if (!video) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "video.unpublish", "video", id), before: { status: video.status }, after: { status: "archived" } },
    async () => {
      await db.update(videos).set({ isCurrent: false, status: "archived", publishedAt: null }).where(eq(videos.id, id));
      const next = await db
        .select({ id: videos.id })
        .from(videos)
        .where(and(eq(videos.repoId, video.repoId), eq(videos.status, "published"), sql`${videos.id} <> ${id}`))
        .orderBy(desc(videos.version))
        .limit(1);
      if (next[0]) {
        await db.update(videos).set({ isCurrent: true }).where(eq(videos.id, next[0].id));
      } else {
        await db.update(repos).set({ status: "approved" }).where(eq(repos.id, video.repoId));
      }
    },
  );
  await revalidateRepo(video.repoId);
}

export async function rollbackVideo(actor: AdminActor, meta: AdminMeta, id: string, version: number): Promise<void> {
  const rows = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
  const video = rows[0];
  if (!video) throw notFound();
  const target = await db
    .select()
    .from(videos)
    .where(and(eq(videos.repoId, video.repoId), eq(videos.version, version)))
    .limit(1);
  const archived = target[0];
  if (!archived) throw notFound();

  await withAudit(
    { ...adminAudit(actor, meta, "video.rollback", "video", id), before: { current: video.version }, after: { version } },
    async () => {
      await db
        .update(videos)
        .set({ isCurrent: false, status: "archived" })
        .where(and(eq(videos.repoId, video.repoId), eq(videos.isCurrent, true)));
      await db
        .update(videos)
        .set({ status: "published", isCurrent: true, publishedAt: new Date() })
        .where(eq(videos.id, archived.id));
      await db.update(repos).set({ status: "published" }).where(eq(repos.id, video.repoId));
    },
  );
  await revalidateRepo(video.repoId);
}

export async function deleteVideo(actor: AdminActor, meta: AdminMeta, id: string): Promise<void> {
  const rows = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
  const video = rows[0];
  if (!video) throw notFound();
  if (video.status !== "archived") throw unprocessable("Only archived versions can be deleted.");
  await withAudit(
    { ...adminAudit(actor, meta, "video.delete", "video", id), before: { version: video.version } },
    async () => {
      await db.delete(videos).where(eq(videos.id, id));
    },
  );
}

export { getVideoMediaUrls };