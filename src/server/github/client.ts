import { Octokit } from "@octokit/rest";
import { graphql as octokitGraphql } from "@octokit/graphql";
import { env } from "@/lib/env";

/**
 * GitHub API client (spec section 11). Throttles to ~1 call / 2.2s, reads
 * x-ratelimit-* headers, honours retry-after and backs off on secondary rate
 * limits. Both REST and GraphQL go through the same pacing.
 */

const MIN_INTERVAL_MS = 2200;
let lastCallAt = 0;
let lastRateLimitRemaining: number | null = null;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pace(): Promise<void> {
  const wait = lastCallAt + MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastCallAt = Date.now();
}

let rest: Octokit | null = null;

export function getRest(): Octokit {
  if (!rest) {
    rest = new Octokit({ auth: env().GITHUB_API_TOKEN, request: { timeout: 30_000 } });
  }
  return rest;
}

export function hasGithubToken(): boolean {
  return Boolean(env().GITHUB_API_TOKEN);
}

type OctokitResponse = { data: unknown; status: number; headers: Record<string, string | number | undefined>; url: string };

export type GithubResult<T> = { data: T; rateLimitRemaining: number | null };

function readRemaining(headers: Record<string, string | number | undefined>): number | null {
  const raw = headers["x-ratelimit-remaining"];
  const value = Number.parseInt(String(raw ?? ""), 10);
  return Number.isNaN(value) ? null : value;
}

function isRateLimitError(error: unknown): boolean {
  const status = (error as { status?: number }).status;
  return status === 403 || status === 429;
}

function retryAfterSeconds(error: unknown): number | null {
  const headers = (error as { response?: { headers?: Record<string, string | number | undefined> } }).response?.headers;
  const raw = headers?.["retry-after"];
  const value = Number.parseInt(String(raw ?? ""), 10);
  return Number.isNaN(value) ? null : value;
}

/**
 * Run a REST call with pacing and backoff. Throws if the rate limit persists
 * across five attempts.
 */
export async function restWithBackoff<T>(
  fn: () => Promise<{ data: T; status: number; headers: Record<string, string | number | undefined>; url: string }>,
): Promise<GithubResult<T>> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await pace();
    try {
      const response = (await fn()) as OctokitResponse;
      lastRateLimitRemaining = readRemaining(response.headers);
      return { data: response.data as T, rateLimitRemaining: lastRateLimitRemaining };
    } catch (error) {
      if (!isRateLimitError(error)) throw error;
      const retryAfter = retryAfterSeconds(error);
      const waitMs = retryAfter != null ? (retryAfter + 1) * 1000 : 2000 * (attempt + 1);
      await sleep(waitMs);
    }
  }
  throw new Error("GitHub API still rate-limited after retries");
}

let gql: ReturnType<typeof octokitGraphql.defaults> | null = null;

function getGraphql() {
  if (!gql) {
    const token = env().GITHUB_API_TOKEN;
    gql = octokitGraphql.defaults(token ? { headers: { authorization: "token " + token } } : {});
  }
  return gql;
}

/** Remaining quota from the most recent REST call (recorded in ingest_runs). */
export function lastRateLimitRemainingValue(): number | null {
  return lastRateLimitRemaining;
}

/** Run a GraphQL query with pacing and exponential backoff. */
export async function graphqlWithBackoff<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await pace();
    try {
      return (await getGraphql()(query, variables ?? {})) as T;
    } catch (error) {
      if (!isRateLimitError(error)) throw error;
      await sleep(2000 * (attempt + 1));
    }
  }
  throw new Error("GitHub GraphQL still rate-limited after retries");
}
