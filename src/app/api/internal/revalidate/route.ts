import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";

/**
 * POST /api/internal/revalidate (spec section 9). Guarded by X-Internal-Secret
 * and reachable only by the worker after publishing. Not listed publicly.
 */
const bodySchema = z.object({
  paths: z.array(z.string().min(1).max(300)).max(50).default([]),
});

export async function POST(request: Request): Promise<NextResponse> {
  const secret = request.headers.get("x-internal-secret");
  if (secret !== env().INTERNAL_API_SECRET) {
    return NextResponse.json({ error: { code: "forbidden", message: "Forbidden." } }, { status: 403 });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: { code: "validation_error", message: "Invalid paths payload." } },
      { status: 400 },
    );
  }

  const paths = [...new Set(body.paths)].map((path) => (path.startsWith("/") ? path : "/" + path));
  for (const path of paths) {
    revalidatePath(path);
  }

  return NextResponse.json({ ok: true, revalidated: paths.length });
}
