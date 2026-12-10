import { type NextRequest } from "next/server";
import { enforceRateLimit, getApiContext } from "@/server/api/request";
import { jsonOk, notFound, withErrorHandling } from "@/server/api/errors";
import { getRepoPageData } from "@/server/services/repos";
import { isValidRepo } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** GET /api/repos/{owner}/{repo} (spec §9): repo detail with media and related. */
export const GET = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ owner: string; repo: string }> }) => {
    const limited = await enforceRateLimit(request, "anonymousRead");
    if (limited) return limited;

    const ctx = await getApiContext(request);
    const { owner, repo } = await params;
    if (!isValidRepo(owner, repo)) throw notFound();

    const data = await getRepoPageData(owner, repo, ctx.user?.id ?? null);
    if (!data) throw notFound();
    if (data.repo.status === "hidden" || data.repo.status === "delisted") throw notFound();

    const published = data.repo.status === "published" && data.video?.status === "published";
    return jsonOk({
      published,
      repo: data.repo,
      media: published ? data.media : null,
      categories: data.categories,
      goals: data.goals,
      alternatives: data.alternatives,
      related: data.related,
      isSaved: data.isSaved,
      saveCount: data.saveCount,
    });
  },
);
