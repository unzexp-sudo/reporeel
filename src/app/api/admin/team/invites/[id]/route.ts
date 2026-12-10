import { deleteInvite } from "@/server/services/admin/members";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const DELETE = adminRoute("team.manage", "DELETE", async ({ context, request, params, ip }) => {
  await deleteInvite({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id);
  return adminJson({ ok: true });
});