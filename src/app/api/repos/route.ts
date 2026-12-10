import { type NextRequest } from "next/server";
import { enforceRateLimit, getApiContext } from "@/server/api/request";
import { jsonOk, withErrorHandling } from "@/server/api/errors";
import { listRepos } from "@/server/services/repos";
import { reposQuerySchema } from "@/lib/validators/repo";

export const dynamic = "force-dynamic";

/**
 * GET /api/repos (spec §9): list and filter per the Explore page. Multi-value
 * filters (difficulty/cost/platform) use repeated query params, which the
 * shared parseQuery helper drops, so they are read with getAll() here.
 */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const limited = await enforceRateLimit(request, "anonymousRead");
  if (limited) return limited;

  const ctx = await getApiContext(request);
  const sp = request.nextUrl.searchParams;

  const query = reposQuerySchema.parse({
    tab: sp.get("tab") ?? undefined,
    sort: sp.get("sort") ?? undefined,
    window: sp.get("window") ?? undefined,
    category: sp.get("category") ?? undefined,
    goal: sp.get("goal") ?? undefined,
    difficulty: sp.getAll("difficulty"),
    cost: sp.getAll("cost"),
    platform: sp.getAll("platform"),
    gpu: sp.get("gpu") ?? undefined,
    license: sp.get("license") ?? undefined,
    q: sp.get("q") ?? undefined,
    collection: sp.get("collection") ?? undefined,
    cursor: sp.get("cursor") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });

  const result = await listRepos({ ...query, userId: ctx.user?.id ?? null });
  return jsonOk(result);
});
