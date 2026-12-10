import { type NextRequest } from "next/server";
import { z } from "zod";
import { enforceRateLimit, getApiContext } from "@/server/api/request";
import { jsonOk, withErrorHandling } from "@/server/api/errors";
import { getFeedRepos } from "@/server/services/repos";

export const dynamic = "force-dynamic";

const feedQuerySchema = z.object({
  category: z.string().max(80).optional(),
  seed: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(60).default(60),
});

/** GET /api/feed (spec §9): feed items with optional category and session seed. */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const limited = await enforceRateLimit(request, "anonymousRead");
  if (limited) return limited;

  const ctx = await getApiContext(request);
  const sp = request.nextUrl.searchParams;
  const query = feedQuerySchema.parse({
    category: sp.get("category") ?? undefined,
    seed: sp.get("seed") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });

  const items = await getFeedRepos({
    category: query.category,
    seed: query.seed,
    limit: query.limit,
    userId: ctx.user?.id ?? null,
  });
  return jsonOk({ items });
});
