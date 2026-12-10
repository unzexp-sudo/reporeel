import { type NextRequest } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { withErrorHandling } from "@/server/api/errors";
import { notFound } from "@/server/api/errors";
import { db } from "@/server/db";
import { repos, videos } from "@/server/db/schema";
import { getDownloadUrl } from "@/server/media/sign";
import { getCurrentUser } from "@/server/auth/session";
import { isFlagEnabled } from "@/server/services/settings";
import { recordShareEvent } from "@/server/services/events";

export const dynamic = "force-dynamic";

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ videoId: string }> }) => {
    if (!(await isFlagEnabled("downloads_enabled"))) throw notFound();

    const { videoId } = await params;
    if (!z.string().uuid().safeParse(videoId).success) throw notFound();

    const rows = await db
      .select({
        downloadKey: videos.downloadKey,
        owner: repos.owner,
        name: repos.name,
        repoId: repos.id,
      })
      .from(videos)
      .innerJoin(repos, eq(repos.id, videos.repoId))
      .where(and(eq(videos.id, videoId), eq(videos.isCurrent, true), eq(videos.status, "published")))
      .limit(1);
    const video = rows[0];
    if (!video || !video.downloadKey) throw notFound();

    const url = await getDownloadUrl(video.downloadKey, `${video.owner}-${video.name}.mp4`);
    if (!url) throw notFound();

    const user = await getCurrentUser();
    await recordShareEvent({
      channel: "download",
      repoId: video.repoId,
      videoId,
      userId: user?.id ?? null,
      anonId: request.cookies.get("rr_anon")?.value ?? null,
      referrer: request.headers.get("referer")?.slice(0, 500) ?? null,
    });

    return new Response(null, { status: 302, headers: { Location: url } });
  },
);
