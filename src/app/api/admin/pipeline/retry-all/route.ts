import { retryAllFailed } from "@/server/services/admin/pipeline";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("pipeline.manage", "POST", async () => adminJson(await retryAllFailed()));
