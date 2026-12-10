import { createInvite, listTeam } from "@/server/services/admin/members";
import { parseJson } from "@/server/api/request";
import { inviteSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("team.manage", "GET", async () => adminJson(await listTeam()));

export const POST = adminRoute("team.manage", "POST", async ({ context, request, ip }) => {
  const { email, role } = await parseJson(request, inviteSchema);
  const invite = await createInvite({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, email, role);
  return adminJson(invite, 201);
});