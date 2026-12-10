import { NextResponse } from "next/server";
import { getSql } from "@/server/db";
import { pingRedis, redisEnabled } from "@/server/redis";

export const dynamic = "force-dynamic";

/**
 * Readiness probe (spec section 9): database, Redis, media storage and the two
 * security keys. Railway healthchecks /api/health (liveness); alerting should
 * watch this endpoint, which is red until every production variable is set.
 */
export async function GET() {
  const checks: Record<string, boolean> = { database: false, redis: false };

  if (process.env.NODE_ENV === "production") {
    const driver = process.env.MEDIA_DRIVER === "db" ? "db" : "s3";
    const localEndpoint = /localhost|127\.0\.0\.1/.test(process.env.S3_ENDPOINT ?? "");
    checks.objectStorage =
      driver === "db"
        ? true
        : process.env.S3_LOCAL_STUB !== "true" && Boolean(process.env.S3_ENDPOINT) && !localEndpoint;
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

  const ok = Object.values(checks).every(Boolean) && (checks.redis || !redisEnabled());
  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 503 });
}
