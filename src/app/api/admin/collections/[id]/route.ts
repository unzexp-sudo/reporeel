import { deleteCollection, getCollectionAdmin, updateCollection } from "@/server/services/admin/collections-admin";
import { parseJson } from "@/server/api/request";
import { collectionPatchSchema } from "@/server/services/admin/schemas";
import { notFound } from "@/server/api/errors";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("collections.edit", "GET", async ({ params }) => {
  const detail = await getCollectionAdmin(params.id);
  if (!detail) throw notFound();
  return adminJson(detail);
});

export const PATCH = adminRoute("collections.edit", "PATCH", async ({ context, request, params, ip }) => {
  const input = await parseJson(request, collectionPatchSchema);
  const collection = await updateCollection({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id, input);
  return adminJson(collection);
});

export const DELETE = adminRoute("collections.edit", "DELETE", async ({ context, request, params, ip }) => {
  await deleteCollection({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id);
  return adminJson({ ok: true });
});