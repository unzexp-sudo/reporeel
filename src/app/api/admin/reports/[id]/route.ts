import { z } from "zod";
import { actionReport, dismissReport } from "@/server/services/admin/community-admin";
import { parseJson } from "@/server/api/request";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["dismiss", "action"]),
  note: z.string().min(1).max(1000),
  action: z.enum(["hide_repo", "delete_list", "suspend_profile"]).optional(),
});

export const POST = adminRoute("reports.handle", "POST", async ({ context, request, params, ip }) => {
  const input = await parseJson(request, schema);
  const meta = { ip, userAgent: request.headers.get("user-agent") };
  const actor = { user: context.user, role: context.role };
  if (input.type === "dismiss") await dismissReport(actor, meta, params.id, input.note);
  else await actionReport(actor, meta, params.id, input.note, input.action);
  return adminJson({ ok: true });
});