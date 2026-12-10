import { NextResponse } from "next/server";
import { withErrorHandling } from "@/server/api/errors";
import { getCollectionForOg } from "@/server/services/repos";
import { renderCollectionOgImage } from "@/server/services/og";
import { getObjectBytes, objectExists, putObject } from "@/server/media/storage";

export const dynamic = "force-dynamic";

/** GET /api/og/list/{id} (spec §9): 1200x630 collection Open Graph image. */
export const GET = withErrorHandling(
  async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return new NextResponse("Not found", { status: 404 });
    }
    const collection = await getCollectionForOg(id);
    if (!collection) return new NextResponse("Not found", { status: 404 });

    const cacheKey = "og/lists/" + collection.id + ".png";
    const headers = {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    };

    if (await objectExists(cacheKey)) {
      const bytes = await getObjectBytes(cacheKey);
      return new NextResponse(new Uint8Array(bytes), { headers });
    }

    const image = await renderCollectionOgImage({
      title: collection.title,
      description: collection.description,
      count: collection.count,
    });
    const bytes = Buffer.from(await image.arrayBuffer());
    await putObject(cacheKey, bytes, "image/png", "public, max-age=31536000, immutable");
    return new NextResponse(bytes, { headers });
  },
);
