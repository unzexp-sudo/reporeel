import { NextResponse } from "next/server";
import { withErrorHandling } from "@/server/api/errors";
import { getPublishedRepoForOg } from "@/server/services/repos";
import { renderRepoOgImage } from "@/server/services/og";
import { getObjectBytes, objectExists, putObject } from "@/server/media/storage";
import { isValidRepo } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * GET /api/og/repo/{owner}/{repo} (spec §3.4/§9): 1200x630 PNG generated with
 * next/og, cached in the media bucket under og/repos/{repoId}.png.
 */
export const GET = withErrorHandling(
  async (_request: Request, { params }: { params: Promise<{ owner: string; repo: string }> }) => {
    const { owner, repo } = await params;
    if (!isValidRepo(owner, repo)) {
      return new NextResponse("Not found", { status: 404 });
    }
    const item = await getPublishedRepoForOg(owner, repo);
    if (!item) return new NextResponse("Not found", { status: 404 });

    const cacheKey = "og/repos/" + item.id + ".png";
    const headers = {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    };

    if (await objectExists(cacheKey)) {
      const bytes = await getObjectBytes(cacheKey);
      return new NextResponse(new Uint8Array(bytes), { headers });
    }

    const image = await renderRepoOgImage({
      title: item.title ?? item.owner + "/" + item.name,
      fullName: owner + "/" + repo,
      tagline: item.tagline,
      difficulty: item.difficulty,
      cost: item.cost,
      stars: item.stars,
      language: item.language,
    });
    const bytes = Buffer.from(await image.arrayBuffer());
    await putObject(cacheKey, bytes, "image/png", "public, max-age=31536000, immutable");
    return new NextResponse(bytes, { headers });
  },
);
