import { Badge } from "@/components/ui/badge";
import { DifficultyBadge } from "@/components/repo/difficulty-badge";
import { COST_LABELS } from "@/lib/constants";
import type { Repo } from "@/server/db/schema";

function formatDate(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/** Editorial + GitHub badges shown on the repo page (spec §5). */
export function RepoBadges({ repo }: { repo: Repo }) {
  const updated = formatDate(repo.ghPushedAt);
  return (
    <div className="flex flex-wrap gap-2" aria-label="Repository details">
      <DifficultyBadge difficulty={repo.difficulty} />
      <Badge variant="default">{COST_LABELS[repo.cost]}</Badge>
      <Badge variant={repo.needsGpu ? "warning" : "default"}>
        {repo.needsGpu ? "GPU needed" : "No GPU needed"}
      </Badge>
      {repo.licenseSpdx ? <Badge variant="outline">{repo.licenseSpdx}</Badge> : null}
      {repo.language ? <Badge variant="outline">{repo.language}</Badge> : null}
      {updated ? <Badge variant="outline">Updated {updated}</Badge> : null}
    </div>
  );
}
