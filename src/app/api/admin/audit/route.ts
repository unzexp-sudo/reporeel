import { type NextRequest } from "next/server";
import { parseQuery } from "@/server/api/request";
import { listAudit } from "@/server/services/admin/audit-admin";
import { auditQuerySchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("audit.read", "GET", async ({ request }) => {
  const query = parseQuery(request as unknown as NextRequest, auditQuerySchema);
  return adminJson(await listAudit(query));
});