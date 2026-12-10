import { setCollectionItems } from "@/server/services/admin/collections-admin";
import { parseJson } from "@/server/api/request";
import { collectionItemsSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const PUT = adminRoute("collections.edit", "PUT", async ({ context, request, params, ip }) => {
  const { items } = await parseJson(request, collectionItemsSchema);
  const result = await setCollectionItems({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, params.id, items);
  return adminJson(result);
});