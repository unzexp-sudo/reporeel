import { publishedReposForPicker } from "@/server/services/admin/repos-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("catalog.edit", "GET", async ({ request }) => {
  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? undefined;
  return adminJson(await publishedReposForPicker(q));
});