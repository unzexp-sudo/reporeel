import { getAdminTaxonomy } from "@/server/services/admin/repos-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("catalog.edit", "GET", async () => adminJson(await getAdminTaxonomy()));