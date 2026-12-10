import { publishVideoTransaction } from "@/server/services/admin/videos-admin";
import { parseJson } from "@/server/api/request";
import { videoPublishSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("video.publish", "POST", async ({ context, request, params, ip }) => {
  const { publishAt } = await parseJson(request, videoPublishSchema);
  const date = publishAt ? new Date(publishAt) : undefined;
  await publishVideoTransaction(params.id, { user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, date);
  return adminJson({ ok: true });
});