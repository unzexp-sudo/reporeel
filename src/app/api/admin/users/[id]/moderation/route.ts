import { z } from "zod";
import { banUser, suspendUser, unbanUser } from "@/server/services/admin/community-admin";
import { parseJson } from "@/server/api/request";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

const schema = z.object({ action: z.enum(["suspend", "ban", "unban"]), reason: z.string().max(280).optional() });

export const POST = adminRoute("users.moderate", "POST", async ({ context, request, params, ip }) => {
  const { action } = await parseJson(request, schema);
  const meta = { ip, userAgent: request.headers.get("user-agent") };
  const actor = { user: context.user, role: context.role };
  if (action === "suspend") await suspendUser(actor, meta, params.id);
  else if (action === "ban") await banUser(actor, meta, params.id);
  else await unbanUser(actor, meta, params.id);
  return adminJson({ ok: true });
});