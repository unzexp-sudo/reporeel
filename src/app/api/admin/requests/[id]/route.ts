import { z } from "zod";
import { acceptRequest, declineRequest, mergeRequest } from "@/server/services/admin/community-admin";
import { parseJson } from "@/server/api/request";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["accept", "decline", "merge"]),
  reason: z.string().max(280).optional(),
  targetRequestId: z.string().uuid().optional(),
});

export const POST = adminRoute("requests.manage", "POST", async ({ context, request, params, ip }) => {
  const input = await parseJson(request, schema);
  const meta = { ip, userAgent: request.headers.get("user-agent") };
  const actor = { user: context.user, role: context.role };
  if (input.action === "accept") await acceptRequest(actor, meta, params.id);
  else if (input.action === "decline") await declineRequest(actor, meta, params.id, input.reason);
  else {
    if (!input.targetRequestId) throw new Error("targetRequestId is required to merge.");
    await mergeRequest(actor, meta, params.id, input.targetRequestId);
  }
  return adminJson({ ok: true });
});