import { type NextRequest, NextResponse } from "next/server";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { env } from "@/lib/env";
import { getAuth } from "@/server/auth/auth";
import { db } from "@/server/db";
import { authUser } from "@/server/db/schema";
import { ensureProfile } from "@/server/auth/hooks";

export const dynamic = "force-dynamic";

/**
 * Test-only auth bypass (spec section 16). Issues a real Better Auth session
 * for a fixture user so Playwright can sign in without OAuth. Returns 404
 * unless E2E_AUTH_BYPASS is set; the env layer refuses production boots with
 * the flag on.
 */

const SESSION_COOKIE = "rr.session_token";
const SESSION_DAYS = 30;

async function issueSession(email: string, name: string) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await db
    .select({ id: authUser.id, name: authUser.name })
    .from(authUser)
    .where(eq(authUser.email, normalizedEmail))
    .limit(1);

  let userId: string;
  if (user.length > 0) {
    userId = user[0]!.id;
  } else {
    userId = randomUUID();
    await db
      .insert(authUser)
      .values({
        id: userId,
        name,
        email: normalizedEmail,
        emailVerified: true,
      })
      .onConflictDoNothing();
  }

  await ensureProfile({ id: userId, email: normalizedEmail, name, image: null });

  // Create the session through Better Auth itself so the row, expiry and any
  // adapter expectations stay in sync with the installed version.
  const auth = getAuth();
  const context = await auth.$context;
  const session = await context.internalAdapter.createSession(userId, false);
  const token = session.token;

  // Better Auth stores a signed cookie: "<token>.<base64 HMAC-SHA256>", URI
  // encoded (see better-call signCookieValue). Anything else is rejected by
  // ctx.getSignedCookie() and getSession returns null.
  const signature = createHmac("sha256", env().BETTER_AUTH_SECRET)
    .update(token)
    .digest("base64");
  const cookie = encodeURIComponent(`${token}.${signature}`);
  return { userId, email: normalizedEmail, cookie };
}

export async function GET(request: NextRequest) {
  if (!env().E2E_AUTH_BYPASS) {
    return NextResponse.json({ error: { code: "not_found", message: "Not found." } }, { status: 404 });
  }
  const email = request.nextUrl.searchParams.get("email") ?? "fixture@example.com";
  const name = request.nextUrl.searchParams.get("name") ?? "Fixture User";
  const result = await issueSession(email, name);

  const response = NextResponse.json({ ok: true, user: { id: result.userId, email: result.email }, cookie: result.cookie });
  response.headers.set(
    "Set-Cookie",
    `${SESSION_COOKIE}=${result.cookie}; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}; SameSite=Lax`,
  );
  return response;
}

export async function POST(request: NextRequest) {
  if (!env().E2E_AUTH_BYPASS) {
    return NextResponse.json({ error: { code: "not_found", message: "Not found." } }, { status: 404 });
  }
  let email = "fixture@example.com";
  let name = "Fixture User";
  try {
    const body = (await request.json()) as { email?: string; name?: string };
    if (body.email) email = body.email;
    if (body.name) name = body.name;
  } catch {
    // Fall back to the default fixture user.
  }

  const result = await issueSession(email, name);
  const response = NextResponse.json({ ok: true, user: { id: result.userId, email: result.email }, cookie: result.cookie });
  response.headers.set(
    "Set-Cookie",
    `${SESSION_COOKIE}=${result.cookie}; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}; SameSite=Lax`,
  );
  return response;
}
