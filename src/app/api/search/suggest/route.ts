import { type NextRequest } from "next/server";
import { z } from "zod";
import { enforceRateLimit, getApiContext } from "@/server/api/request";
import { jsonOk, withErrorHandling } from "@/server/api/errors";
import { searchSuggest } from "@/server/services/search";

export const dynamic = "force-dynamic";

const suggestQuerySchema = z.object({
  q: z.string().trim().min(2).max(120),
  limit: z.coerce.number().int().min(1).max(24).default(8),
});

/** GET /api/search/suggest?q= (spec §9): top 8 suggestions. */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const limited = await enforceRateLimit(request, "anonymousRead");
  if (limited) return limited;

  await getApiContext(request);
  const sp = request.nextUrl.searchParams;
  const query = suggestQuerySchema.parse({
    q: sp.get("q") ?? "",
    limit: sp.get("limit") ?? undefined,
  });

  const items = await searchSuggest(query.q, query.limit);
  return jsonOk({ items });
});
