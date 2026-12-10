import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Which social providers this deployment can actually start a sign-in with.
 * The login dialog uses it so an unconfigured provider shows a clear message
 * instead of a button that silently does nothing.
 *
 * Read from `process.env` rather than `env()` on purpose: this route must
 * answer even when other required variables are missing, because that is
 * exactly the state an operator is debugging.
 */
export function GET() {
  return NextResponse.json({
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
  });
}
