import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { enforceRateLimit } from "@/server/api/request";
import { jsonNoContent, notFound } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { removeListItem } from "@/server/services/lists";

export const dynamic = "force-dynamic";

export const DELETE = withErrorHandling(
  async (
    request: NextRequest,
    { params }: { params: Promise<{ id: string; repoId: string }> },
  ) => {
    const user = await requireUser();
    const limited = await enforceRateLimit(request, "userMutation", user.id);
    if (limited) return limited;
    const { id, repoId } = await params;
    if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(repoId).success) {
      throw notFound("List not found.");
    }
    await removeListItem(user.id, id, repoId);
    return jsonNoContent();
  },
);
