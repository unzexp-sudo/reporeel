import { reprocessVideo } from "@/server/services/admin/videos-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("video.manage", "POST", async ({ context, request, params, ip }) => {
  await reprocessVideo({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id);
  return adminJson({ ok: true });
});