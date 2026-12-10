import { getRest, restWithBackoff } from "@/server/github/client";

/** Minimal repo shape shared by search and enrichment. */
export type SearchRepo = {
  githubId: number;
  owner: string;
  name: string;
  description: string | null;
  homepageUrl: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  isArchived: boolean;
  isFork: boolean;
  createdAt: Date | null;
  pushedAt: Date | null;
  language: string | null;
  licenseSpdx: string | null;
};

type SearchItem = {
  id: number;
  full_name?: string;
  owner?: { login?: string } | null;
  name?: string;
  description?: string | null;
  homepage?: string | null;
  topics?: string[];
  stargazers_count?: number;
  forks_count?: number;
  open_issues_count?: number;
  archived?: boolean;
  fork?: boolean;
  created_at?: string | null;
  pushed_at?: string | null;
  language?: string | null;
  license?: { spdx_id?: string | null } | null;
};

function toSearchRepo(item: SearchItem): SearchRepo | null {
  const [owner, name] = (item.full_name ?? "").split("/");
  if (!owner || !name) return null;
  return {
    githubId: item.id,
    owner,
    name,
    description: item.description ?? null,
    homepageUrl: item.homepage ?? null,
    topics: item.topics ?? [],
    stars: item.stargazers_count ?? 0,
    forks: item.forks_count ?? 0,
    openIssues: item.open_issues_count ?? 0,
    isArchived: item.archived ?? false,
    isFork: item.fork ?? false,
    createdAt: item.created_at ? new Date(item.created_at) : null,
    pushedAt: item.pushed_at ? new Date(item.pushed_at) : null,
    language: item.language ?? null,
    licenseSpdx: item.license?.spdx_id ?? null,
  };
}

/**
 * Search GitHub by topic (spec section 11). One query per page, throttled by
 * the client. Returns the raw candidate rows for the filter/enrich pipeline.
 */
export async function searchByTopic(
  topic: string,
  options: { minStars: number; pushedWithinDays: number; pagesPerTopic: number },
): Promise<SearchRepo[]> {
  const since = new Date(Date.now() - options.pushedWithinDays * 86_400_000).toISOString().slice(0, 10);
  const query = "topic:" + topic + " stars:>=" + options.minStars + " archived:false fork:false pushed:>=" + since;
  const results: SearchRepo[] = [];
  for (let page = 1; page <= options.pagesPerTopic; page += 1) {
    const { data } = await restWithBackoff(() =>
      getRest().search.repos({ q: query, per_page: 100, page, sort: "stars", order: "desc" }),
    );
    const items = (data as { items?: SearchItem[] }).items ?? [];
    for (const item of items) {
      const repo = toSearchRepo(item);
      if (repo) results.push(repo);
    }
    if (items.length < 100) break;
  }
  return results;
}
