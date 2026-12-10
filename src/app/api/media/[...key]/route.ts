import { NextResponse } from "next/server";
import { readLocalObject, usesAppMediaRoute } from "@/server/media/storage";

export const dynamic = "force-dynamic";

/**
 * Development-only media route backing the local storage stub. In production
 * media bytes never pass through the web app (spec section 3.4).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  if (!usesAppMediaRoute()) {
    return new NextResponse("Not found", { status: 404 });
  }
  const { key } = await params;
  const path = key.join("/");
  try {
    const { bytes, contentType } = await readLocalObject(path);
    const download = new URL(request.url).searchParams.get("download");
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Cache-Control": download ? "private, max-age=0" : "public, max-age=31536000, immutable",
      "Accept-Ranges": "none",
    };
    if (download) {
      headers["Content-Disposition"] = `attachment; filename="${download.replace(/"/g, "")}"`;
    }
    return new NextResponse(new Uint8Array(bytes), { status: 200, headers });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}