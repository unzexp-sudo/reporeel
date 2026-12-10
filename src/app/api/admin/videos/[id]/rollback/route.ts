import { rollbackVideo } from "@/server/services/admin/videos-admin";
import { parseJson } from "@/server/api/request";
import { videoRollbackSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("video.publish", "POST", async ({ context, request, params, ip }) => {
  const { version } = await parseJson(request, videoRollbackSchema);
  await rollbackVideo({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id, version);
  return adminJson({ ok: true });
});