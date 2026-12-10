/**
 * Hard filters and flags for ingestion (spec section 11). Rejected repos stay
 * viewable in admin and can be overridden there.
 */

export const SAFETY_KEYWORDS = [
  "nude",
  "undress",
  "deepfake",
  "deep nude",
  "cracked",
  "warez",
  "pirated software",
  "credential stealer",
  "password stealer",
  "crypto miner",
  "cryptominer",
  "adult content",
  "explicit content",
] as const;

export type FilterRepoInput = {
  isArchived: boolean;
  isFork: boolean;
  pushedAt: Date | null;
  stars: number;
  forks: number;
  openIssues: number;
  createdAt: Date | null;
  description: string | null;
  topics: string[];
  readme: string | null;
  licenseSpdx: string | null;
};

export type FilterDecision = {
  reject: boolean;
  reason: string | null;
  suspiciousStars: boolean;
  missingLicense: boolean;
  stale: boolean;
};

/** Lowercased safety scan over description, topics and README. */
export function safetyHit(repo: FilterRepoInput): string | null {
  const haystack = [
    repo.description ?? "",
    repo.topics.join(" "),
    repo.readme ?? "",
  ]
    .join(" ")
    .toLowerCase();
  for (const keyword of SAFETY_KEYWORDS) {
    if (haystack.includes(keyword)) return keyword;
  }
  return null;
}

/**
 * Suspicious stars: flag when stars / (forks + 1) > 80, or a repo under 60
 * days old has over 3,000 stars and no open issues.
 */
export function isSuspiciousStars(repo: FilterRepoInput): boolean {
  if (repo.stars / (repo.forks + 1) > 80) return true;
  if (!repo.createdAt) return false;
  const ageDays = (Date.now() - repo.createdAt.getTime()) / 86_400_000;
  return ageDays < 60 && repo.stars > 3000 && repo.openIssues === 0;
}

export type HardFilterOptions = {
  minStars: number;
  pushedWithinDays: number;
  source: "search" | "manual" | "curated";
};

/** Apply the spec's hard filters. Manual sources skip the star threshold. */
export function hardFilter(repo: FilterRepoInput, options: HardFilterOptions): FilterDecision {
  const stale = !repo.pushedAt || Date.now() - repo.pushedAt.getTime() > options.pushedWithinDays * 86_400_000;
  const hit = safetyHit(repo);
  if (repo.isArchived) return { reject: true, reason: "archived", suspiciousStars: false, missingLicense: !repo.licenseSpdx, stale };
  if (stale) return { reject: true, reason: "stale_push", suspiciousStars: isSuspiciousStars(repo), missingLicense: !repo.licenseSpdx, stale: true };
  if (options.source === "search" && repo.stars < options.minStars) {
    return { reject: true, reason: "below_star_threshold", suspiciousStars: isSuspiciousStars(repo), missingLicense: !repo.licenseSpdx, stale };
  }
  if (hit) return { reject: true, reason: "safety:" + hit, suspiciousStars: isSuspiciousStars(repo), missingLicense: !repo.licenseSpdx, stale };
  return {
    reject: false,
    reason: null,
    suspiciousStars: isSuspiciousStars(repo),
    missingLicense: !repo.licenseSpdx,
    stale,
  };
}
