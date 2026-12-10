import { NextResponse } from "next/server";
import { getSql } from "@/server/db";
import { pingRedis, redisEnabled } from "@/server/redis";

export const dynamic = "force-dynamic";

/**
 * Readiness probe (spec section 9): database, Redis, object storage and the two
 * security keys. Railway healthchecks /api/health (liveness); alerting should
 * watch this endpoint, which is red until every production variable is set.
 */
export async function GET() {
  const checks: Record<string, boolean> = { database: false, redis: false };

  if (process.env.NODE_ENV === "production") {
    checks.objectStorage = process.env.S3_LOCAL_STUB !== "true";
    checks.authSecret = (process.env.BETTER_AUTH_SECRET ?? "").length >= 16;
    try {
      checks.adminTotpKey = Buffer.from(process.env.ADMIN_TOTP_ENCRYPTION_KEY ?? "", "base64").length === 32;
    } catch {
      checks.adminTotpKey = false;
    }
  }

  try {
    const sql = getSql();
    await sql`select 1`;
    checks.database = true;
  } catch {
    checks.database = false;
  }

  checks.redis = await pingRedis();

  // Redis is required in production but optional when REDIS_URL is unset, so it
  // is the only check that may pass by being disabled.
  const ok =
    checks.database &&
    (checks.redis || !redisEnabled()) &&
    (checks.objectStorage ?? true) &&
    (checks.authSecret ?? true) &&
    (checks.adminTotpKey ?? true);
  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 503 });
}
