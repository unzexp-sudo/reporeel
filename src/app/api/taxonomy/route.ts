import { type NextRequest, NextResponse } from "next/server";
import { enforceRateLimit, getApiContext } from "@/server/api/request";
import { withErrorHandling } from "@/server/api/errors";
import { getTaxonomy } from "@/server/services/repos";
import { kvGetJson, kvSetJson } from "@/server/redis";

export const dynamic = "force-dynamic";

const TAXONOMY_CACHE_KEY = "taxonomy";
const TAXONOMY_TTL_SECONDS = 60 * 60;

/** GET /api/taxonomy (spec §9/§14.2): categories and goals, cached 1 hour. */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const limited = await enforceRateLimit(request, "anonymousRead");
  if (limited) return limited;

  await getApiContext(request);

  const cached = await kvGetJson<Awaited<ReturnType<typeof getTaxonomy>>>(TAXONOMY_CACHE_KEY);
  const data = cached ?? (await getTaxonomy());
  if (!cached) await kvSetJson(TAXONOMY_CACHE_KEY, data, TAXONOMY_TTL_SECONDS);

  return NextResponse.json(data, {
    headers: { "Cache-Control": "public, s-maxage=3600, max-age=3600" },
  });
});
