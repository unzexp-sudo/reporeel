import { type NextRequest } from "next/server";
import { parseQuery } from "@/server/api/request";
import { listQueue } from "@/server/services/admin/repos-admin";
import { queueQuerySchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("queue.triage", "GET", async ({ request }) => {
  const query = parseQuery(request as unknown as NextRequest, queueQuerySchema);
  return adminJson(await listQueue(query));
});