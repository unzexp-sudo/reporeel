import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { getAdminMembership, requireAdmin, type AdminContext } from "@/server/auth/session";
import { ApiError, errorResponse, notFound } from "@/server/api/errors";
import { enforceRateLimit, requestIp } from "@/server/api/request";
import type { Capability } from "@/server/auth/permissions";

/** Shared helpers for /api/admin/* route handlers (spec section 9/12.1). */

export type AdminRouteCtx = {
  context: AdminContext;
  request: Request;
  params: Record<string, string>;
  ip: string;
};

export type AdminMembership = { sessionId: string; userId: string; role: string; totpEnrolled: boolean };

function allowedOrigin(origin: string): boolean {
  const allowed = [env().NEXT_PUBLIC_SITE_URL, env().BETTER_AUTH_URL].filter(Boolean);
  return allowed.some((url) => {
    try {
      return new URL(url).origin === origin;
    } catch {
      return false;
    }
  });
}

/** JSON response with no-store + noindex for admin routes. */
export function adminJson(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

/** Verify the Origin header on mutations (spec section 12.1). */
export function verifyOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigin(origin)) {
    return errorResponse(new ApiError(403, "origin_invalid", "Request origin is not allowed."));
  }
  return null;
}

/**
 * Wrap a capability-gated route: Origin check (mutations), 404 for non-members,
 * per-user rate limit, requireAdmin(capability) and JSON error handling.
 */
export function adminRoute(
  capability: Capability,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  handler: (ctx: AdminRouteCtx) => Promise<Response>,
  options?: { stepUp?: boolean; allowUnverifiedMfa?: boolean },
) {
  return async (request: Request, routeArgs: { params: Promise<Record<string, string>> }): Promise<Response> => {
    try {
      if (method !== "GET") {
        const originError = verifyOrigin(request);
        if (originError) return originError;
      }
      const membership = await getAdminMembership();
      if (!membership) return errorResponse(notFound());
      const limited = await enforceRateLimit(request, "adminApi", membership.userId);
      if (limited) return limited;
      const context = await requireAdmin(capability, {
        requireStepUp: options?.stepUp,
        allowUnverifiedMfa: options?.allowUnverifiedMfa,
      });
      const params = await routeArgs.params;
      return await handler({ context, request, params, ip: requestIp(request) });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/**
 * Pre-capability guard for MFA / session routes: only members pass (404 otherwise),
 * rate-limited per user, and the handler receives the membership plus request meta.
 */
export async function adminMembershipGuard(
  request: Request,
  handler: (ctx: { membership: AdminMembership; request: Request; ip: string }) => Promise<Response>,
): Promise<Response> {
  try {
    const membership = await getAdminMembership();
    if (!membership) return errorResponse(notFound());
    const limited = await enforceRateLimit(request, "adminApi", membership.userId);
    if (limited) return limited;
    return await handler({ membership, request, ip: requestIp(request) });
  } catch (error) {
    return errorResponse(error);
  }
}