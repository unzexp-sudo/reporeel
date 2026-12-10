import { NextResponse } from "next/server";
import { getSql } from "@/server/db";
import { pingRedis, redisEnabled } from "@/server/redis";

export const dynamic = "force-dynamic";

/** Readiness probe: database and Redis (spec section 9). */
export async function GET() {
  const checks: Record<string, boolean> = { database: false, redis: false };
  if (process.env.NODE_ENV === "production") {
    checks.objectStorage = process.env.S3_LOCAL_STUB !== "true";
  }
  try {
    const sql = getSql();
    await sql`select 1`;
    checks.database = true;
  } catch {
    checks.database = false;
  }
  checks.redis = await pingRedis();
  const ok =
    checks.database &&
    (checks.redis || !redisEnabled()) &&
    (checks.objectStorage ?? true);
  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 503 });
}
