import { parseJson } from "@/server/api/request";
import { addRepos } from "@/server/services/admin/repos-admin";
import { addReposSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("queue.triage", "POST", async ({ context, request, ip }) => {
  const { urls } = await parseJson(request, addReposSchema);
  const result = await addRepos({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, urls);
  return adminJson(result);
});