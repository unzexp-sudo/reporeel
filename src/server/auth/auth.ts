import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb } from "@/server/db";
import { authAccount, authSession, authUser, authVerification } from "@/server/db/schema";
import { env } from "@/lib/env";
import { onUserCreated } from "@/server/auth/hooks";

/**
 * Better Auth with Google + GitHub only (spec section 6). No passwords, no
 * magic links. Sessions last 30 days with a daily sliding refresh; admin
 * sessions are separately capped by the MFA flag in Redis.
 *
 * Built lazily so `next build` never needs a database connection.
 */
function buildAuth() {
  const config = env();

  const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
  if (config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: config.GOOGLE_CLIENT_ID,
      clientSecret: config.GOOGLE_CLIENT_SECRET,
    };
  }
  if (config.GITHUB_CLIENT_ID && config.GITHUB_CLIENT_SECRET) {
    socialProviders.github = {
      clientId: config.GITHUB_CLIENT_ID,
      clientSecret: config.GITHUB_CLIENT_SECRET,
    };
  }

  return betterAuth({
    appName: "RepoReel",
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      usePlural: false,
      schema: {
        user: authUser,
        session: authSession,
        account: authAccount,
        verification: authVerification,
      },
    }),
    emailAndPassword: { enabled: false },
    socialProviders,
    // Field names are the Drizzle property names; the adapter reads the real
    // snake_case column names from the table objects passed as `schema`.
    user: {},
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: false },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google", "github"],
        allowDifferentEmails: false,
      },
    },
    verification: {},
    advanced: {
      cookiePrefix: "rr",
      useSecureCookies: config.NODE_ENV === "production",
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
      },
    },
    trustedOrigins: [config.NEXT_PUBLIC_SITE_URL, config.BETTER_AUTH_URL].filter(
      (value, index, all) => Boolean(value) && all.indexOf(value) === index,
    ),
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await onUserCreated({
              id: user.id,
              email: user.email,
              name: user.name,
              image: user.image,
            });
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof buildAuth>;

let instance: Auth | undefined;

export function getAuth(): Auth {
  if (!instance) instance = buildAuth();
  return instance;
}

/** Test helper. */
export function resetAuthInstance(): void {
  instance = undefined;
}
