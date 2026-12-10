import { updatePoster } from "@/server/services/admin/videos-admin";
import { parseJson } from "@/server/api/request";
import { videoPosterSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("video.manage", "POST", async ({ context, request, params, ip }) => {
  const { posterTimeMs } = await parseJson(request, videoPosterSchema);
  await updatePoster({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id, posterTimeMs);
  return adminJson({ ok: true });
});