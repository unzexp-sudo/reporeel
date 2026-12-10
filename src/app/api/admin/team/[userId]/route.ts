import { revokeMember } from "@/server/services/admin/members";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const DELETE = adminRoute("team.manage", "DELETE", async ({ context, request, params, ip }) => {
  await revokeMember({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.userId);
  return adminJson({ ok: true });
});