import { unpublishVideo } from "@/server/services/admin/videos-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("video.publish", "POST", async ({ context, request, params, ip }) => {
  await unpublishVideo({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id);
  return adminJson({ ok: true });
});