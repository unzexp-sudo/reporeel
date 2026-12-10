import { saveIngest } from "@/server/services/admin/settings-admin";
import { parseJson } from "@/server/api/request";
import { ingestSettingsSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const PUT = adminRoute("settings.edit", "PUT", async ({ context, request, ip }) => {
  const input = await parseJson(request, ingestSettingsSchema);
  await saveIngest({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, input);
  return adminJson({ ok: true });
});