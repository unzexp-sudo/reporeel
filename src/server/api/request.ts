import { type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, ApiError } from "@/server/api/errors";
import { checkRateLimit, clientIp, rateLimitResponse, type RateLimitName } from "@/server/rate-limit";
import { getCurrentUser, type SessionUser } from "@/server/auth/session";

/**
 * Route-handler wrapper that turns thrown `ApiError`s (and anything else) into
 * the spec section 9 error envelope. Re-exported here so route modules have a
 * single import for request helpers.
 */
export { withErrorHandling } from "@/server/api/errors";

export type ApiContext = {
  ip: string;
  user: SessionUser | null;
};

/** Parse and validate a JSON body, returning a typed value or throwing 400. */
export async function parseJson<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw badRequest("Expected a JSON body.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(400, "validation_error", "Some fields need attention.", {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

/** Validate query parameters with Zod. */
export function parseQuery<T extends z.ZodType>(request: NextRequest, schema: T): z.infer<T> {
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const result = schema.safeParse(params);
  if (!result.success) {
    throw new ApiError(400, "validation_error", "Those filters are not valid.", {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

export function requestIp(request: Request): string {
  return clientIp(request.headers);
}

/** Enforce a rate limit bucket; returns a 429 response instead of throwing. */
export async function enforceRateLimit(
  request: Request,
  bucket: RateLimitName,
  subject?: string,
): Promise<Response | null> {
  const key = subject ?? requestIp(request);
  const result = await checkRateLimit(bucket, key);
  return result.allowed ? null : rateLimitResponse(result);
}

/**
 * Resolve the API context: client IP, current user and (optionally) a rate
 * limit check. Handlers call this first (spec section 9: auth, then limits).
 */
export async function getApiContext(
  request: Request,
  options?: { bucket?: RateLimitName; requireAuth?: boolean },
): Promise<ApiContext> {
  const ip = requestIp(request);
  if (options?.bucket) {
    const limited = await enforceRateLimit(request, options.bucket);
    if (limited) throw limited;
  }
  const user = await getCurrentUser().catch(() => null);
  if (options?.requireAuth && !user) {
    const { unauthorized } = await import("@/server/api/errors");
    throw unauthorized();
  }
  return { ip, user };
}

export class RateLimitedResponse extends Error {
  constructor(readonly response: Response) {
    super("rate limited");
  }
}
