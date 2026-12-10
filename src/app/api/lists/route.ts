import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson } from "@/server/api/request";
import { jsonCreated, jsonOk } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/api/request";
import { createList, listOwnLists } from "@/server/services/lists";
import { SITE_LIMITS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().min(1).max(SITE_LIMITS.listTitleMax),
  description: z.string().max(SITE_LIMITS.listDescriptionMax).optional(),
  isPublic: z.boolean().optional(),
  items: z.array(z.string().uuid()).max(SITE_LIMITS.itemsPerList).optional(),
});

export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const limited = await enforceRateLimit(request, "userMutation", user.id);
  if (limited) return limited;
  const lists = await listOwnLists(user.id);
  return jsonOk({ lists });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const limited = await enforceRateLimit(request, "listCreate", user.id);
  if (limited) return limited;
  const body = await parseJson(request, createSchema);
  const list = await createList(user.id, {
    title: body.title,
    description: body.description ?? null,
    isPublic: body.isPublic,
    items: body.items,
  });
  return jsonCreated({ list });
});
