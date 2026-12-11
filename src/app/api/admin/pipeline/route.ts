import { listPipeline } from "@/server/services/admin/pipeline";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("pipeline.manage", "GET", async () =>
  adminJson({ items: await listPipeline() }),
);
