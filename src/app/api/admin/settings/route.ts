import { getAdminSettings } from "@/server/services/admin/settings-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("settings.edit", "GET", async () => adminJson(await getAdminSettings()));