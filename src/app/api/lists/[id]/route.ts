import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson } from "@/server/api/request";
import { jsonNoContent, jsonOk, notFound } from "@/server/api/errors";
import { getCurrentUser, requireUser } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/api/request";
import { deleteList, getList, updateList } from "@/server/services/lists";
import { SITE_LIMITS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  title: z.string().min(1).max(SITE_LIMITS.listTitleMax).optional(),
  description: z.string().max(SITE_LIMITS.listDescriptionMax).nullable().optional(),
  isPublic: z.boolean().optional(),
});

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw notFound("List not found.");
    const viewer = await getCurrentUser();
    const list = await getList(id, viewer?.id ?? null);
    if (!list) throw notFound("List not found.");
    return jsonOk({ list });
  },
);

export const PATCH = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const user = await requireUser();
    const limited = await enforceRateLimit(request, "userMutation", user.id);
    if (limited) return limited;
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw notFound("List not found.");
    const body = await parseJson(request, patchSchema);
    const list = await updateList(user.id, id, body);
    return jsonOk({ list });
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const user = await requireUser();
    const limited = await enforceRateLimit(request, "userMutation", user.id);
    if (limited) return limited;
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw notFound("List not found.");
    await deleteList(user.id, id);
    return jsonNoContent();
  },
);
