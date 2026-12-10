import { NextResponse, type NextRequest } from "next/server";

/**
 * Next.js 16 calls this "Proxy" (formerly middleware).
 * Responsibilities (spec section 14.1): security headers, CSP, admin no-store
 * and noindex. Route-level authorisation lives in the server, never here.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdmin = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  const isEmbed = pathname.startsWith("/embed");
  const isDev = process.env.NODE_ENV !== "production";

  const bucketHost = (() => {
    try {
      return new URL(process.env.S3_ENDPOINT ?? "http://127.0.0.1:9000").host;
    } catch {
      return "127.0.0.1:9000";
    }
  })();

  // A nonce-based CSP requires every page to render dynamically (the nonce must
  // exist in the HTML), which would defeat ISR on the public site, and Next's
  // inline hydration bootstrap needs 'unsafe-inline' on prerendered pages. The
  // CSP below therefore keeps a strict source allowlist without a nonce; XSS
  // is mitigated by never rendering user text as HTML. See docs/DECISIONS.md.
  const scriptSrc = isDev
    ? `'self' 'unsafe-inline' 'unsafe-eval'`
    : `'self' 'unsafe-inline'`;

  const csp = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://${bucketHost} https://avatars.githubusercontent.com https://lh3.googleusercontent.com`,
    `media-src 'self' blob: https://${bucketHost}`,
    isDev ? "connect-src 'self' ws: wss: http://127.0.0.1:*" : "connect-src 'self'",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    isEmbed ? "frame-ancestors *" : "frame-ancestors 'self'",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  );
  response.headers.set("X-Frame-Options", isEmbed ? "ALLOWALL" : "SAMEORIGIN");
  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }

  if (isAdmin) {
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
