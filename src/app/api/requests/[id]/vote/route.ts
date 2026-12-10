import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { enforceRateLimit } from "@/server/api/request";
import { jsonOk, notFound } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { unvoteRequest, voteRequest } from "@/server/services/requests";

export const dynamic = "force-dynamic";

export const PUT = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const user = await requireUser();
    const limited = await enforceRateLimit(request, "userMutation", user.id);
    if (limited) return limited;
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw notFound("Request not found.");
    const result = await voteRequest(user.id, id);
    return jsonOk(result);
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const user = await requireUser();
    const limited = await enforceRateLimit(request, "userMutation", user.id);
    if (limited) return limited;
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw notFound("Request not found.");
    const result = await unvoteRequest(user.id, id);
    return jsonOk(result);
  },
);
