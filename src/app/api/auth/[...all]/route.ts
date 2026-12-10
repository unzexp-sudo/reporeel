import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth/auth";

/**
 * Better Auth catch-all handler. Kept lazy so `next build` does not need a
 * database connection or OAuth credentials.
 */
function handlers() {
  return toNextJsHandler(getAuth());
}

export function GET(request: Request) {
  return handlers().GET(request);
}

export function POST(request: Request) {
  return handlers().POST(request);
}
