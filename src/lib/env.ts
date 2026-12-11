import { z } from "zod";

/**
 * Environment contract (spec section 3.5). Validated once on first access so
 * that a missing variable fails fast with a readable message.
 *
 * Provider note: DeepSeek replaces Anthropic everywhere (docs/DECISIONS.md).
 */

const boolString = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => v === "true" || v === "1");

const csv = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

const serverSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),

  DATABASE_URL: z.string().min(1),
  REDIS_URL: optionalString,

  BETTER_AUTH_SECRET: z.string().min(16),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),

  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  GITHUB_CLIENT_ID: optionalString,
  GITHUB_CLIENT_SECRET: optionalString,
  GITHUB_API_TOKEN: optionalString,

  S3_ENDPOINT: z.string().default("http://127.0.0.1:9000"),
  S3_REGION: z.string().default("auto"),
  S3_ACCESS_KEY_ID: z.string().default("minioadmin"),
  S3_SECRET_ACCESS_KEY: z.string().default("minioadmin"),
  S3_BUCKET_MEDIA: z.string().default("reporeel-media"),
  S3_BUCKET_BACKUPS: z.string().default("reporeel-backups"),
  S3_LOCAL_STUB: boolString,
  /**
   * Where media bytes live. "s3" is the production path (Railway Buckets).
   * "db" stores small fixture media in Postgres and serves it through the app,
   * which is useful for staging deployments that have no bucket service yet.
   */
  MEDIA_DRIVER: z.enum(["s3", "db"]).default("s3"),

  DEEPSEEK_API_KEY: optionalString,
  DEEPSEEK_BASE_URL: z.string().url().default("https://api.deepseek.com"),
  DEEPSEEK_MODEL_FAST: z.string().default("deepseek-chat"),
  DEEPSEEK_MODEL_WRITER: z.string().default("deepseek-reasoner"),
  AI_DAILY_BUDGET_USD: z.coerce.number().nonnegative().default(5),

  ELEVENLABS_API_KEY: optionalString,
  ELEVENLABS_VOICE_ID_MAIN: optionalString,
  ELEVENLABS_MODEL: z.string().default("eleven_multilingual_v2"),

  ADMIN_BOOTSTRAP_OWNERS: csv,
  ADMIN_TOTP_ENCRYPTION_KEY: optionalString,
  ADMIN_SESSION_HOURS: z.coerce.number().positive().default(8),
  ADMIN_IP_ALLOWLIST: csv,

  ALERT_WEBHOOK_URL: optionalString,
  ALERT_DIGEST_HOUR_UTC: z.coerce.number().int().min(0).max(23).default(1),

  POSTHOG_KEY: optionalString,
  SENTRY_DSN: optionalString,

  INTERNAL_API_SECRET: z.string().default("dev-internal-secret"),
  WEB_INTERNAL_URL: z.string().url().default("http://localhost:3000"),

  MEDIA_CONCURRENCY: z.coerce.number().int().positive().default(2),

  // Parallelism for the content pipeline. Renders launch headless Chrome, so
  // keep this low unless the worker has memory to spare.
  PIPELINE_SCRIPT_CONCURRENCY: z.coerce.number().int().positive().default(3),
  PIPELINE_RENDER_CONCURRENCY: z.coerce.number().int().positive().default(2),

  E2E_AUTH_BYPASS: boolString,
});

export type AppEnv = z.infer<typeof serverSchema>;

let cached: AppEnv | null = null;

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
}

/** Read and validate the server environment lazily. Throws a readable error. */
export function env(): AppEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      "Invalid environment configuration. Fix the following variables in .env.local (see .env.example):\n" +
        formatIssues(parsed.error),
    );
  }
  const value = parsed.data;

  if (value.NODE_ENV === "production" && value.E2E_AUTH_BYPASS) {
    throw new Error(
      "E2E_AUTH_BYPASS must never be set when NODE_ENV=production (spec section 3.5).",
    );
  }
  if (value.NODE_ENV === "production") {
    // OAuth redirects are built from BETTER_AUTH_URL. A localhost value in a
    // hosted deploy produces `redirect_uri_mismatch` at the provider (or no
    // visible reaction at all), so say it loudly in the deploy logs.
    const isLocal = (url: string) => {
      try {
        const host = new URL(url).hostname;
        return host === "localhost" || host === "127.0.0.1" || host === "::1";
      } catch {
        return true;
      }
    };
    if (isLocal(value.BETTER_AUTH_URL) || isLocal(value.NEXT_PUBLIC_SITE_URL)) {
      console.warn(
        "[env] BETTER_AUTH_URL/NEXT_PUBLIC_SITE_URL still point at a local address while NODE_ENV=production. Social sign-in will fail with redirect_uri_mismatch; set both to the public https URL (see docs/RAILWAY.md).",
      );
    }
  }
  if (value.NODE_ENV === "production" && value.S3_LOCAL_STUB) {
    // `next build` forces NODE_ENV=production even for local production builds,
    // so this cannot be a hard failure. Readiness refuses to serve in
    // production with the local stub enabled instead (see /api/ready).
    console.warn(
      "[env] S3_LOCAL_STUB is enabled with NODE_ENV=production. This is only valid for local production builds; /api/ready will report not-ready and the deploy must set S3_LOCAL_STUB=false.",
    );
  }

  cached = value;
  return value;
}

export const isProduction = () => env().NODE_ENV === "production";
export const isDevelopment = () => env().NODE_ENV === "development";
export const isTest = () => env().NODE_ENV === "test";

/** Values that are safe to use on the client (build-time inlined). */
export const publicConfig = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;

/** Test-only hooks may reset the cache between test files. */
export function resetEnvCache(): void {
  cached = null;
}
