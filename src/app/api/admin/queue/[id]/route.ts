import { getRepoAdmin } from "@/server/services/admin/repos-admin";
import { notFound } from "@/server/api/errors";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("queue.triage", "GET", async ({ params }) => {
  const detail = await getRepoAdmin(params.id);
  if (!detail) throw notFound();
  return adminJson(detail);
});