import Link from "next/link";

export type GoalChipData = {
  slug: string;
  name: string;
  emoji: string | null;
};

export function GoalChip({ goal }: { goal: GoalChipData }) {
  return (
    <Link
      href={"/goal/" + goal.slug}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
    >
      {goal.emoji ? <span aria-hidden="true">{goal.emoji}</span> : null}
      {goal.name}
    </Link>
  );
}
