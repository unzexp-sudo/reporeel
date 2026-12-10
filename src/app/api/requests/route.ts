import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson, parseQuery, enforceRateLimit } from "@/server/api/request";
import { jsonCreated, jsonOk, notFound } from "@/server/api/errors";
import { getCurrentUser, requireUser } from "@/server/auth/session";
import { createRequest, listRequests } from "@/server/services/requests";
import { isFlagEnabled } from "@/server/services/settings";
import { cursorQuerySchema } from "@/lib/validators/common";

export const dynamic = "force-dynamic";

const postSchema = z.object({
  githubFullName: z.string().min(1).max(300),
});

export const GET = withErrorHandling(async (request: NextRequest) => {
  if (!(await isFlagEnabled("requests_enabled"))) throw notFound();
  const viewer = await getCurrentUser();
  const query = parseQuery(request, cursorQuerySchema);
  const result = await listRequests({
    viewerUserId: viewer?.id ?? null,
    cursor: query.cursor,
    limit: query.limit,
  });
  return jsonOk(result);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  if (!(await isFlagEnabled("requests_enabled"))) throw notFound();
  const user = await requireUser();
  const limited = await enforceRateLimit(request, "newRequest", user.id);
  if (limited) return limited;
  const body = await parseJson(request, postSchema);
  const result = await createRequest(user.id, body.githubFullName);
  return jsonCreated(result);
});
