import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson, enforceRateLimit } from "@/server/api/request";
import { jsonOk, notFound } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { reorderList } from "@/server/services/lists";
import { SITE_LIMITS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const schema = z.object({
  repoIds: z.array(z.string().uuid()).max(SITE_LIMITS.itemsPerList),
});

export const PUT = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const user = await requireUser();
    const limited = await enforceRateLimit(request, "userMutation", user.id);
    if (limited) return limited;
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw notFound("List not found.");
    const body = await parseJson(request, schema);
    await reorderList(user.id, id, body.repoIds);
    return jsonOk({ ok: true });
  },
);
