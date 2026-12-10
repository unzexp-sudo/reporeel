import { z } from "zod";
import { cancelJob } from "@/server/services/admin/jobs-admin";
import { parseJson } from "@/server/api/request";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

const schema = z.object({ jobId: z.string().min(1).max(80), name: z.string().min(1).max(80) });

export const POST = adminRoute("jobs.run", "POST", async ({ context, request, ip }) => {
  const { jobId, name } = await parseJson(request, schema);
  await cancelJob({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, name, jobId);
  return adminJson({ ok: true });
});