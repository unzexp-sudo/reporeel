import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson, parseQuery, enforceRateLimit } from "@/server/api/request";
import { jsonOk } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { addFavorite, listFavorites, savedFiltersSchema } from "@/server/services/favorites";
import { cursorQuerySchema } from "@/lib/validators/common";

export const dynamic = "force-dynamic";

const getQuerySchema = savedFiltersSchema.merge(cursorQuerySchema);
const postSchema = z.object({ repoId: z.string().uuid() });

export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const limited = await enforceRateLimit(request, "userMutation", user.id);
  if (limited) return limited;
  const query = parseQuery(request, getQuerySchema);
  const result = await listFavorites({
    userId: user.id,
    filters: query,
    cursor: query.cursor,
    limit: query.limit,
  });
  return jsonOk(result);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const limited = await enforceRateLimit(request, "userMutation", user.id);
  if (limited) return limited;
  const body = await parseJson(request, postSchema);
  const result = await addFavorite(user.id, body.repoId);
  return jsonOk(result, 201);
});
