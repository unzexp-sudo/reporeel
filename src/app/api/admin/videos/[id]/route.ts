import { deleteVideo, getVideoAdmin } from "@/server/services/admin/videos-admin";
import { notFound } from "@/server/api/errors";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("video.manage", "GET", async ({ params }) => {
  const detail = await getVideoAdmin(params.id);
  if (!detail) throw notFound();
  return adminJson(detail);
});

export const DELETE = adminRoute("video.manage", "DELETE", async ({ context, request, params, ip }) => {
  await deleteVideo({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id);
  return adminJson({ ok: true });
});