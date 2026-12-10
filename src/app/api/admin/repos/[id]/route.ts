import { getRepoAdmin, patchRepoEditorial } from "@/server/services/admin/repos-admin";
import { parseJson } from "@/server/api/request";
import { repoEditorialPatchSchema } from "@/lib/validators/repo";
import { notFound } from "@/server/api/errors";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("catalog.edit", "GET", async ({ params }) => {
  const detail = await getRepoAdmin(params.id);
  if (!detail) throw notFound();
  return adminJson(detail);
});

export const PATCH = adminRoute("catalog.edit", "PATCH", async ({ context, request, params, ip }) => {
  const patch = await parseJson(request, repoEditorialPatchSchema);
  const detail = await patchRepoEditorial({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id, patch);
  return adminJson(detail);
});