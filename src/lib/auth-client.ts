"use client";

import { createAuthClient } from "better-auth/react";

/**
 * Auth client for the browser. The base URL is intentionally left to
 * Better Auth, which defaults to `window.location.origin`: baking
 * `NEXT_PUBLIC_SITE_URL` in at build time breaks sign-in whenever the app is
 * served from a different host (preview deploys, the Railway default domain,
 * or a build that ran without the variable).
 */
export const authClient = createAuthClient();

export const { useSession, signIn, signOut } = authClient;

/**
 * Sign out, then hard-navigate so the browser cannot show a cached session.
 *
 * A client-side `router.replace` after `signOut()` keeps the cached session in
 * the router tree for a frame, which reads as "the logout button does nothing".
 * A full navigation also clears any open dropdown state and forces the server
 * components to re-render unauthenticated.
 */
export async function signOutAndExit(to = "/"): Promise<void> {
  try {
    await signOut();
  } catch {
    // Fall through: navigating away is still better than leaving the user stuck.
  } finally {
    window.location.replace(to);
  }
}
