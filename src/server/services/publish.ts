import { and, asc, eq, isNotNull, lte } from "drizzle-orm";
import { db } from "@/server/db";
import {
  categories,
  goals,
  repoCategories,
  repoGoals,
  repos,
  videos,
} from "@/server/db/schema";
import { writeAudit, type AuditActor } from "@/server/services/audit";
import { env } from "@/lib/env";

/**
 * Publishing (spec section 10). publishVideo marks a video published and
 * current, archives the previous current video, moves the repo to published
 * (setting published_at the first time), writes the audit entry, then
 * revalidates the affected public routes.
 */
export async function revalidatePaths(paths: string[]): Promise<void> {
  const base = env().WEB_INTERNAL_URL;
  const secret = env().INTERNAL_API_SECRET;
  try {
    await fetch(base + "/api/internal/revalidate", {
      method: "POST",
      headers: { "content-type": "application/json", "x-internal-secret": secret },
      body: JSON.stringify({ paths }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("[publish] revalidation request failed", error);
  }
}

export type PublishResult = { repoId: string; owner: string; name: string; firstTime: boolean };

export async function publishVideo(videoId: string, actor: AuditActor = { userId: null, role: null }): Promise<PublishResult | null> {
  const videoRows = await db.select().from(videos).where(eq(videos.id, videoId)).limit(1);
  const video = videoRows[0];
  if (!video) return null;

  const repoRows = await db.select().from(repos).where(eq(repos.id, video.repoId)).limit(1);
  const repo = repoRows[0];
  if (!repo) return null;

  const firstTime = repo.status !== "published";
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(videos)
      .set({ isCurrent: false, status: "archived", updatedAt: now })
      .where(and(eq(videos.repoId, video.repoId), eq(videos.isCurrent, true)));
    await tx
      .update(videos)
      .set({ status: "published", isCurrent: true, publishedAt: video.publishAt ?? now, updatedAt: now })
      .where(eq(videos.id, video.id));
    await tx
      .update(repos)
      .set({ status: "published", publishedAt: firstTime ? now : repo.publishedAt, updatedAt: now })
      .where(eq(repos.id, repo.id));
  });

  await writeAudit({
    actor,
    action: "video.publish",
    targetType: "video",
    targetId: video.id,
    after: { videoId: video.id, repoId: repo.id, firstTime },
  });

  const [categoryRows, goalRows] = await Promise.all([
    db
      .select({ slug: categories.slug })
      .from(repoCategories)
      .innerJoin(categories, eq(categories.id, repoCategories.categoryId))
      .where(eq(repoCategories.repoId, repo.id)),
    db
      .select({ slug: goals.slug })
      .from(repoGoals)
      .innerJoin(goals, eq(goals.id, repoGoals.goalId))
      .where(eq(repoGoals.repoId, repo.id)),
  ]);

  const paths = [
    "/",
    "/" + repo.owner + "/" + repo.name,
    ...categoryRows.map((row) => "/category/" + row.slug),
    ...goalRows.map((row) => "/goal/" + row.slug),
  ];
  await revalidatePaths(paths);

  return { repoId: repo.id, owner: repo.owner, name: repo.name, firstTime };
}

/** videos.publish_due (spec 13): publish every ready video whose time arrived. */
export async function publishDueVideos(): Promise<number> {
  const due = await db
    .select({ id: videos.id })
    .from(videos)
    .where(and(eq(videos.status, "ready"), isNotNull(videos.publishAt), lte(videos.publishAt, new Date())))
    .orderBy(asc(videos.publishAt))
    .limit(100);

  let published = 0;
  for (const row of due) {
    const result = await publishVideo(row.id);
    if (result) published += 1;
  }
  return published;
}
