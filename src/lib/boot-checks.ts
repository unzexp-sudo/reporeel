/**
 * Secret-free production configuration checks, shared by the boot diagnostics
 * (src/instrumentation.ts) and GET /api/diagnostics so a deploy problem can be
 * diagnosed from the browser or curl without reading container logs.
 */

export type BootProblem = {
  key: string;
  message: string;
};

function looksLocal(value: string): boolean {
  return /localhost|127\.0\.0\.1|0\.0\.0\.0|:5433\b/.test(value);
}

function totpKeyBytes(value: string | undefined): number {
  try {
    return Buffer.from(value ?? "", "base64").length;
  } catch {
    return 0;
  }
}

export function collectConfigProblems(): BootProblem[] {
  const problems: BootProblem[] = [];
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const authUrl = process.env.BETTER_AUTH_URL ?? "";
  const dbUrl = process.env.DATABASE_URL ?? "";
  const s3Endpoint = process.env.S3_ENDPOINT ?? "";
  const internalUrl = process.env.WEB_INTERNAL_URL ?? "";

  if (process.env.NODE_ENV !== "production") {
    problems.push({ key: "NODE_ENV", message: "NODE_ENV is not production - production deploys must run with NODE_ENV=production." });
  }
  if (!origin || looksLocal(origin)) {
    problems.push({ key: "NEXT_PUBLIC_SITE_URL", message: "is " + (origin || "(unset)") + " - set the public https URL and redeploy (it is inlined at build time)." });
  }
  if (!authUrl || looksLocal(authUrl)) {
    problems.push({ key: "BETTER_AUTH_URL", message: "is " + (authUrl || "(unset)") + " - set the public https URL." });
  }
  if (!dbUrl) {
    problems.push({ key: "DATABASE_URL", message: "is unset - reference the Postgres service variable." });
  } else if (looksLocal(dbUrl)) {
    problems.push({ key: "DATABASE_URL", message: "points at localhost/5433 - use the Postgres private-network URL." });
  }
  if (!process.env.REDIS_URL) {
    problems.push({ key: "REDIS_URL", message: "is unset - reference the Redis service; production requires it." });
  }
  const mediaDriver = process.env.MEDIA_DRIVER === "db" ? "db" : "s3";
  if (mediaDriver === "db") {
    // Media is served from Postgres through /api/media; no bucket required.
  } else if (process.env.S3_LOCAL_STUB === "true") {
    problems.push({ key: "S3_LOCAL_STUB", message: "must be false in production, otherwise media 404s and /api/ready is red." });
  } else if (!s3Endpoint || looksLocal(s3Endpoint)) {
    problems.push({ key: "S3_ENDPOINT", message: "is " + (s3Endpoint || "(unset)") + " - use the bucket's injected endpoint, or set MEDIA_DRIVER=db." });
  }
  if (!process.env.BETTER_AUTH_SECRET || (process.env.BETTER_AUTH_SECRET ?? "").length < 16) {
    problems.push({ key: "BETTER_AUTH_SECRET", message: "is missing or shorter than 16 characters." });
  }
  if (totpKeyBytes(process.env.ADMIN_TOTP_ENCRYPTION_KEY) !== 32) {
    problems.push({
      key: "ADMIN_TOTP_ENCRYPTION_KEY",
      message: "must decode to exactly 32 bytes; generate with openssl rand -base64 32 (current value decodes to " + totpKeyBytes(process.env.ADMIN_TOTP_ENCRYPTION_KEY) + " bytes).",
    });
  }
  if (!process.env.INTERNAL_API_SECRET || process.env.INTERNAL_API_SECRET === "dev-internal-secret") {
    problems.push({ key: "INTERNAL_API_SECRET", message: "is unset or the development default - the worker revalidation hook is unprotected." });
  }
  if (!internalUrl || looksLocal(internalUrl)) {
    problems.push({ key: "WEB_INTERNAL_URL", message: "is " + (internalUrl || "(unset)") + " - set the public https URL so the worker can revalidate the web cache." });
  }
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GITHUB_CLIENT_ID) {
    problems.push({ key: "OAUTH", message: "GOOGLE_CLIENT_ID / GITHUB_CLIENT_ID are unset - sign-in will be unavailable." });
  }
  return problems;
}