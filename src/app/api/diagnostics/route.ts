import { NextResponse } from "next/server";
import { collectConfigProblems } from "@/lib/boot-checks";

export const dynamic = "force-dynamic";

/**
 * Secret-free deployment self-check: `curl https://your-domain/api/diagnostics`.
 * Lists missing or local-development configuration so a broken deploy can be
 * diagnosed without opening the Railway logs. Only variable names and reasons
 * are returned, never values.
 */
export async function GET() {
  const problems = collectConfigProblems();
  return NextResponse.json(
    {
      ok: problems.length === 0,
      environment: process.env.NODE_ENV,
      problems,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
