import Link from "next/link";
import type { RepoCard } from "@/lib/validators/repo";
import { DIFFICULTY_LABELS, type Difficulty } from "@/lib/constants";
import { isReservedSlug } from "@/config/reserved-slugs";
import { Badge } from "@/components/ui/badge";

const difficultyVariant: Record<Difficulty, "success" | "warning" | "default"> = {
  no_code: "success",
  copy_paste: "warning",
  developer: "default",
};

function repoHref(owner: string, name: string): string {
  return isReservedSlug(owner) ? `/r/${owner}/${name}` : `/${owner}/${name}`;
}

/**
 * Compact 9:16 repo card used on Saved, Lists and Profiles (spec section 4.4
 * VideoCard is owned by the catalog agent; this is the community-facing tile).
 */
export function RepoTile({ repo }: { repo: RepoCard }) {
  return (
    <Link href={repoHref(repo.owner, repo.name)} className="group flex flex-col gap-2">
      <div className="relative aspect-reel overflow-hidden rounded-[16px] border border-line bg-surface-2">
        {repo.posterSmUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- presigned media uses plain <img> (spec 14.2)
          <img
            src={repo.posterSmUrl}
            alt={repo.title}
            width={360}
            height={640}
            loading="lazy"
            className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid size-full place-items-center text-xs text-muted">No preview</div>
        )}
        {repo.difficulty ? (
          <Badge variant={difficultyVariant[repo.difficulty]} className="absolute left-2 top-2">
            {DIFFICULTY_LABELS[repo.difficulty]}
          </Badge>
        ) : null}
      </div>
      <div className="space-y-0.5 px-0.5">
        <p className="truncate font-mono text-xs text-muted">
          {repo.owner}/{repo.name}
        </p>
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-ink">{repo.title}</h3>
      </div>
    </Link>
  );
}
