import { z } from "zod";
import { getAiPause, setAiPause } from "@/server/services/admin/jobs-admin";
import { parseJson } from "@/server/api/request";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("jobs.read", "GET", async () => adminJson({ paused: await getAiPause() }));

const schema = z.object({ paused: z.boolean() });
export const POST = adminRoute("jobs.run", "POST", async ({ context, request, ip }) => {
  const { paused } = await parseJson(request, schema);
  await setAiPause({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, paused);
  return adminJson({ paused });
});