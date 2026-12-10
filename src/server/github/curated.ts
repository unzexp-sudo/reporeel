import { parseRepoInput } from "@/lib/utils";

/**
 * Curated awesome-list sources (spec section 11): fetch the README and extract
 * github.com/{owner}/{repo} links, deduped case-insensitively.
 */
export function extractGithubLinks(markdown: string): { owner: string; name: string }[] {
  const seen = new Set<string>();
  const out: { owner: string; name: string }[] = [];
  const re = /github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(markdown)) !== null) {
    const parsed = parseRepoInput(match[0] ?? "");
    if (!parsed) continue;
    const key = (parsed.owner + "/" + parsed.name).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(parsed);
  }
  return out;
}

/** Fetch a curated source URL (fixed outbound fetch allowed by spec 14.1). */
export async function fetchCuratedSource(url: string): Promise<{ owner: string; name: string }[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, { redirect: "follow", signal: controller.signal });
    if (!response.ok) throw new Error("curated source returned " + response.status);
    const text = await response.text();
    return extractGithubLinks(text);
  } finally {
    clearTimeout(timer);
  }
}
