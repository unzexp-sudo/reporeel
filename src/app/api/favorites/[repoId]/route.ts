import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { enforceRateLimit } from "@/server/api/request";
import { badRequest, jsonNoContent } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { removeFavorite } from "@/server/services/favorites";

export const dynamic = "force-dynamic";

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ repoId: string }> }) => {
    const user = await requireUser();
    const limited = await enforceRateLimit(request, "userMutation", user.id);
    if (limited) return limited;
    const { repoId } = await params;
    if (!z.string().uuid().safeParse(repoId).success) throw badRequest("Invalid repo id.");
    await removeFavorite(user.id, repoId);
    return jsonNoContent();
  },
);
