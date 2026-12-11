import { parseJson } from "@/server/api/request";
import {
  approveScript,
  approveVideo,
  getPipeline,
  requestScriptChanges,
  requestVideoChanges,
  retryPipeline,
} from "@/server/services/admin/pipeline";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";
import { badRequest } from "@/server/api/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

export const GET = adminRoute("pipeline.manage", "GET", async ({ params }) =>
  adminJson(await getPipeline(params.id)),
);

const schema = z.object({
  stage: z.enum(["script", "video"]),
  action: z.enum(["approve", "changes", "retry"]),
  comment: z.string().max(2000).optional(),
});

export const POST = adminRoute("pipeline.manage", "POST", async ({ context, request, params, ip }) => {
  const input = await parseJson(request, schema);
  const actor = { user: context.user, role: context.role };
  const meta = { ip, userAgent: request.headers.get("user-agent") };

  if (input.action === "retry") {
    await retryPipeline(params.id);
    return adminJson({ ok: true });
  }

  if (input.stage === "script") {
    if (input.action === "approve") await approveScript(params.id, actor, meta);
    else {
      if (!input.comment) throw badRequest("Add a comment so the rewrite knows what to change.");
      await requestScriptChanges(params.id, actor, meta, input.comment);
    }
    return adminJson({ ok: true });
  }

  if (input.action === "approve") await approveVideo(params.id, actor, meta);
  else {
    if (!input.comment) throw badRequest("Add a comment so the next render knows what to change.");
    await requestVideoChanges(params.id, actor, meta, input.comment);
  }
  return adminJson({ ok: true });
});
