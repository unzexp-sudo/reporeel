import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";

export const dynamic = "force-dynamic";

/**
 * One anonymous reel per visitor (product decision for phase 1).
 *
 * The first `/api/watch/start` call sets an httpOnly cookie holding the video
 * that was unlocked; asking for a different video afterwards answers 403 and
 * the UI shows the sign-in gate. Signed-in users are unlimited.
 *
 * This is the product gate, not DRM: it stops the UI from serving a second
 * reel to a guest, while catalog pages, posters and teaser previews stay open
 * so search engines and link previews keep working.
 */
const COOKIE_NAME = "rr_free_watch";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

const bodySchema = z.object({ videoId: z.string().min(1).max(120) });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ allowed: false, reason: "invalid" }, { status: 400 });
  }

  const user = await getCurrentUser().catch(() => null);
  if (user) {
    return NextResponse.json({ allowed: true });
  }

  const jar = await cookies();
  const unlockedVideo = jar.get(COOKIE_NAME)?.value;

  if (unlockedVideo && unlockedVideo !== parsed.data.videoId) {
    return NextResponse.json({ allowed: false, reason: "limit" }, { status: 403 });
  }

  if (!unlockedVideo) {
    jar.set(COOKIE_NAME, parsed.data.videoId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: COOKIE_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    });
  }

  return NextResponse.json({ allowed: true });
}
