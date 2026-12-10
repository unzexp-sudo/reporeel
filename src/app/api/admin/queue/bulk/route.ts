import { parseJson } from "@/server/api/request";
import { bulkDecision } from "@/server/services/admin/repos-admin";
import { bulkDecisionSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute(
  "queue.triage",
  "POST",
  async ({ context, request, ip }) => {
    const input = await parseJson(request, bulkDecisionSchema);
    const result = await bulkDecision({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, input.ids, input);
    return adminJson(result);
  },
  { stepUp: true },
);