import { saveAlerts } from "@/server/services/admin/settings-admin";
import { parseJson } from "@/server/api/request";
import { alertsSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const PUT = adminRoute("settings.edit", "PUT", async ({ context, request, ip }) => {
  const { webhookUrl } = await parseJson(request, alertsSchema);
  await saveAlerts({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, webhookUrl);
  return adminJson({ ok: true });
});