import { listReports } from "@/server/services/admin/community-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("reports.handle", "GET", async ({ request }) => {
  const url = new URL(request.url);
  return adminJson(await listReports({ cursor: url.searchParams.get("cursor") ?? undefined, limit: url.searchParams.get("limit") ?? undefined, status: url.searchParams.get("status") ?? undefined }));
});