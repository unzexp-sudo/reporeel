import { getHomepageAdmin, saveHomepage } from "@/server/services/admin/homepage-admin";
import { parseJson } from "@/server/api/request";
import { homepageSettingsSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("homepage.edit", "GET", async () => adminJson(await getHomepageAdmin()));

export const PUT = adminRoute("homepage.edit", "PUT", async ({ context, request, ip }) => {
  const input = await parseJson(request, homepageSettingsSchema);
  const settings = await saveHomepage({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, input);
  return adminJson(settings);
});