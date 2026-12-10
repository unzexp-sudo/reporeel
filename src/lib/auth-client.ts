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
