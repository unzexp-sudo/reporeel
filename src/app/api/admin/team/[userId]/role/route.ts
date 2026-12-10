import { changeRole } from "@/server/services/admin/members";
import { parseJson } from "@/server/api/request";
import { changeRoleSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("team.manage", "POST", async ({ context, request, params, ip }) => {
  const { role } = await parseJson(request, changeRoleSchema);
  await changeRole({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.userId, role);
  return adminJson({ ok: true });
});