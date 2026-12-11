import { z } from "zod";
import { parseJson } from "@/server/api/request";
import { badRequest } from "@/server/api/errors";
import { purgeCatalog } from "@/server/services/admin/topic-import";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

const schema = z.object({ confirm: z.string() });

export const POST = adminRoute(
  "catalog.edit",
  "POST",
  async ({ context, request, ip }) => {
    const input = await parseJson(request, schema);
    if (input.confirm !== "DELETE ALL REPOS") {
      throw badRequest('Type "DELETE ALL REPOS" exactly to confirm.');
    }
    const result = await purgeCatalog(
      { user: context.user, role: context.role },
      { ip, userAgent: request.headers.get("user-agent") },
    );
    return adminJson(result);
  },
);
