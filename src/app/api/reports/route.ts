import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson, enforceRateLimit } from "@/server/api/request";
import { jsonCreated } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { createReport } from "@/server/services/reports";

export const dynamic = "force-dynamic";

const schema = z.object({
  targetType: z.enum(["repo", "list", "profile", "request"]),
  targetId: z.string().min(1).max(100),
  reason: z.enum(["spam", "offensive", "broken", "copyright", "other"]),
  details: z.string().max(1000).optional(),
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const limited = await enforceRateLimit(request, "report", user.id);
  if (limited) return limited;
  const body = await parseJson(request, schema);
  const result = await createReport({
    reporterUserId: user.id,
    targetType: body.targetType,
    targetId: body.targetId,
    reason: body.reason,
    details: body.details ?? null,
  });
  return jsonCreated(result);
});
