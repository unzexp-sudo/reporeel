import { desc, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { repos } from "@/server/db/schema";
import type { Difficulty } from "@/lib/constants";

/**
 * Search service. The command palette uses searchSuggest (top 8, spec §9); the
 * search results page uses searchRepos in ./repos.ts (ranked full-text with a
 * trigram fallback). Both read the trigger-maintained search_tsv column.
 */

export type RepoSuggestion = {
  id: string;
  title: string;
  owner: string;
  name: string;
  tagline: string | null;
  difficulty: Difficulty | null;
};

/** Instant suggestions for the command palette (spec §9: top 8). */
export async function searchSuggest(
  term: string,
  limit = 8,
): Promise<RepoSuggestion[]> {
  const trimmed = term.trim();
  if (trimmed.length < 2) return [];
  const like = `%${trimmed.replace(/[%_]/g, "")}%`;

  const rows = await db
    .select({
      id: repos.id,
      title: repos.title,
      owner: repos.owner,
      name: repos.name,
      tagline: repos.tagline,
      difficulty: repos.difficulty,
    })
    .from(repos)
    .where(
      sql`${repos.status} = 'published' and (
        ${repos.searchTsv} @@ websearch_to_tsquery('english', ${trimmed})
        or ${repos.title} ilike ${like}
        or (${repos.owner} || '/' || ${repos.name}) ilike ${like}
        or ${repos.tagline} ilike ${like}
        or similarity(coalesce(${repos.title}, ''), ${trimmed}) > 0.25
      )`,
    )
    .orderBy(desc(repos.trendingScore), desc(repos.stars))
    .limit(Math.max(1, Math.min(limit, 24)));

  return rows.map((row) => ({
    id: row.id,
    title: row.title ?? `${row.owner}/${row.name}`,
    owner: row.owner,
    name: row.name,
    tagline: row.tagline,
    difficulty: row.difficulty,
  }));
}
