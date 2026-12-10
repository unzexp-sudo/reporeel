import { deleteUser, getUserAdmin } from "@/server/services/admin/community-admin";
import { notFound } from "@/server/api/errors";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("users.read", "GET", async ({ params }) => {
  const user = await getUserAdmin(params.id);
  if (!user) throw notFound();
  return adminJson(user);
});

export const DELETE = adminRoute("users.delete", "DELETE", async ({ context, request, params, ip }) => {
  await deleteUser({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id);
  return adminJson({ ok: true });
});