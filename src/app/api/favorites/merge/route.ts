import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson } from "@/server/api/request";
import { jsonOk } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/api/request";
import { mergeGuestFavorites } from "@/server/services/favorites";
import { SITE_LIMITS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const schema = z.object({
  repoIds: z.array(z.string().uuid()).max(SITE_LIMITS.favoritesMergeMax),
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const limited = await enforceRateLimit(request, "userMutation", user.id);
  if (limited) return limited;
  const body = await parseJson(request, schema);
  const result = await mergeGuestFavorites(user.id, body.repoIds);
  return jsonOk(result);
});
