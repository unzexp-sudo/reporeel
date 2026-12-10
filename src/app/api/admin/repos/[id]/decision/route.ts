import { applyRepoDecision } from "@/server/services/admin/repos-admin";
import { parseJson } from "@/server/api/request";
import { repoDecisionInputSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("catalog.publish", "POST", async ({ context, request, params, ip }) => {
  const input = await parseJson(request, repoDecisionInputSchema);
  const result = await applyRepoDecision({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id, input);
  return adminJson(result);
});