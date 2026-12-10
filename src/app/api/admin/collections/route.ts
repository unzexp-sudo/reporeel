import { createCollection, listCollections } from "@/server/services/admin/collections-admin";
import { parseJson } from "@/server/api/request";
import { collectionCreateSchema } from "@/server/services/admin/schemas";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("collections.edit", "GET", async () => adminJson(await listCollections()));

export const POST = adminRoute("collections.edit", "POST", async ({ context, request, ip }) => {
  const input = await parseJson(request, collectionCreateSchema);
  const collection = await createCollection({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, input);
  return adminJson(collection, 201);
});