import { NextResponse } from "next/server";
import { slidingWindow } from "@/server/redis";
import { RATE_LIMITS } from "@/lib/constants";

export type RateLimitName = keyof typeof RATE_LIMITS;

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
  limit: number;
};

/**
 * Sliding-window rate limit keyed by IP or user (spec section 9).
 * Callers pass a stable subject (ip or user id) plus the bucket name.
 */
export async function checkRateLimit(
  bucket: RateLimitName,
  subject: string,
): Promise<RateLimitResult> {
  const rule = RATE_LIMITS[bucket];
  const result = await slidingWindow(`${bucket}:${subject}`, rule.duration, rule.points);
  return { ...result, limit: rule.points };
}

export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    { error: { code: "rate_limited", message: "Too many requests. Please slow down." } },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfter),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
      },
    },
  );
}

/** Client IP per spec section 3.6: first entry of x-forwarded-for, else x-real-ip. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "127.0.0.1";
}
