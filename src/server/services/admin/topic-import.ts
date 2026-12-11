import { sql } from "drizzle-orm";
import { db } from "@/server/db";
import { repos } from "@/server/db/schema";
import { env } from "@/lib/env";
import { adminAudit, type AdminActor, type AdminMeta } from "@/server/services/admin/shared";
import { withAudit } from "@/server/services/audit";

/**
 * Topic-led catalog import.
 *
 * RepoReel only covers tools that are useful *around* AI products (Claude,
 * OpenAI, DeepSeek), so candidates come from GitHub's topic pages rather than
 * from a generic trending list. The import is deliberately dumb: it stores
 * metadata and leaves scoring, enrichment and editorial judgement to the queue.
 */

type GithubSearchItem = {
  id: number;
  name: string;
  owner: { login: string };
  description: string | null;
  homepage: string | null;
  language: string | null;
  license: { spdx_id: string | null } | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  archived: boolean;
  fork: boolean;
  created_at: string;
  pushed_at: string;
};

export type ImportResult = {
  requested: number;
  imported: number;
  updated: number;
  dropped: number;
  topics: { topic: string; found: number }[];
};

/** Products we do not review: the agents themselves, and aggregator lists. */
const NAME_BLOCKLIST = [/^awesome-/i, /^claude-code$/i, /^codex$/i, /^gemini-cli$/i];
const TEXT_BLOCKLIST = [/curated list/i, /awesome list/i];

function isBlocked(item: GithubSearchItem): boolean {
  const name = item.name;
  const description = item.description ?? "";
  if (NAME_BLOCKLIST.some((pattern) => pattern.test(name))) return true;
  if (TEXT_BLOCKLIST.some((pattern) => pattern.test(description))) return true;
  return false;
}

async function searchTopic(topic: string, perPage: number): Promise<GithubSearchItem[]> {
  const url = new URL("https://api.github.com/search/repositories");
  url.searchParams.set("q", `topic:${topic}`);
  url.searchParams.set("sort", "stars");
  url.searchParams.set("order", "desc");
  url.searchParams.set("per_page", String(perPage));

  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "user-agent": "reporeel-marketing",
  };
  const token = env().GITHUB_API_TOKEN;
  if (token) headers.authorization = `Bearer ${token}`;

  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!response.ok) {
    throw new Error(`GitHub search for topic:${topic} failed (${response.status}).`);
  }
  const body = (await response.json()) as { items?: GithubSearchItem[] };
  return body.items ?? [];
}

export async function importTopics(input: {
  topics: string[];
  limit: number;
  minStars: number;
}): Promise<ImportResult> {
  const topics = input.topics.map((topic) => topic.trim().toLowerCase()).filter(Boolean);
  if (topics.length === 0) throw new Error("Give at least one topic.");

  const perTopic: { topic: string; found: number }[] = [];
  const byId = new Map<number, GithubSearchItem>();

  for (const topic of topics) {
    const items = await searchTopic(topic, Math.min(100, Math.max(input.limit, 25)));
    perTopic.push({ topic, found: items.length });
    for (const item of items) {
      if (item.fork || item.archived) continue;
      if (item.stargazers_count < input.minStars) continue;
      if (isBlocked(item)) continue;
      byId.set(item.id, item);
    }
  }

  const chosen = [...byId.values()]
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, input.limit);

  if (chosen.length === 0) {
    return { requested: 0, imported: 0, updated: 0, dropped: 0, topics: perTopic };
  }

  const rows = chosen.map((item) => ({
    githubId: item.id,
    owner: item.owner.login,
    name: item.name,
    description: item.description,
    homepageUrl: item.homepage || null,
    language: item.language,
    licenseSpdx: item.license?.spdx_id ?? null,
    topics: item.topics ?? [],
    stars: item.stargazers_count,
    forks: item.forks_count,
    openIssues: item.open_issues_count,
    isArchived: item.archived,
    isFork: item.fork,
    ghCreatedAt: new Date(item.created_at),
    ghPushedAt: new Date(item.pushed_at),
    status: "candidate" as const,
  }));

  const inserted = await db
    .insert(repos)
    .values(rows)
    .onConflictDoUpdate({
      target: repos.githubId,
      set: {
        stars: sql`excluded.stars`,
        forks: sql`excluded.forks`,
        openIssues: sql`excluded.open_issues`,
        description: sql`excluded.description`,
        topics: sql`excluded.topics`,
        homepageUrl: sql`excluded.homepage_url`,
        ghPushedAt: sql`excluded.gh_pushed_at`,
        updatedAt: new Date(),
      },
    })
    .returning({ id: repos.id, createdAt: repos.createdAt, updatedAt: repos.updatedAt });

  const fresh = inserted.filter((row) => row.createdAt.getTime() === row.updatedAt.getTime()).length;

  return {
    requested: chosen.length,
    imported: fresh,
    updated: inserted.length - fresh,
    dropped: byId.size - chosen.length,
    topics: perTopic,
  };
}

/**
 * Delete the catalog. Cascades to videos, pipeline items, saves and stats:
 * everything that points at a repo. Guarded by a typed confirmation and a
 * fresh MFA challenge at the route.
 */
export async function purgeCatalog(actor: AdminActor, meta: AdminMeta): Promise<{ deleted: number }> {
  const before = await db.select({ count: sql<number>`count(*)::int` }).from(repos);
  const deleted = Number(before[0]?.count ?? 0);

  await withAudit(
    {
      ...adminAudit(actor, meta, "catalog.purge", "catalog", "all"),
      before: { repos: deleted },
      after: { repos: 0 },
    },
    async () => {
      await db.execute(sql`truncate table repos cascade`);
    },
  );

  return { deleted };
}
