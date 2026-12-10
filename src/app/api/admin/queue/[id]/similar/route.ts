import { similarPublished } from "@/server/services/admin/repos-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("queue.triage", "GET", async ({ params }) => adminJson(await similarPublished(params.id)));