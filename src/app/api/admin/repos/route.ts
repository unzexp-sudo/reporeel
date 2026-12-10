import { type NextRequest } from "next/server";
import { parseQuery } from "@/server/api/request";
import { listReposAdmin } from "@/server/services/admin/repos-admin";
import { adminListQuerySchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("catalog.edit", "GET", async ({ request }) => {
  const query = parseQuery(request as unknown as NextRequest, adminListQuerySchema);
  return adminJson(await listReposAdmin(query));
});