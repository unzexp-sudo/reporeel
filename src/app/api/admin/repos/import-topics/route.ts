import { z } from "zod";
import { parseJson } from "@/server/api/request";
import { importTopics } from "@/server/services/admin/topic-import";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

const schema = z.object({
  topics: z.array(z.string().min(1).max(40)).min(1).max(10),
  limit: z.number().int().min(1).max(100).default(100),
  minStars: z.number().int().min(0).max(100_000).default(1000),
});

export const POST = adminRoute("catalog.edit", "POST", async ({ request }) => {
  const input = await parseJson(request, schema);
  return adminJson(await importTopics(input));
});
