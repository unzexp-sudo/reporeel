import { sendTestAlert } from "@/server/services/admin/settings-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("settings.edit", "POST", async () => {
  const result = await sendTestAlert();
  return adminJson(result);
});