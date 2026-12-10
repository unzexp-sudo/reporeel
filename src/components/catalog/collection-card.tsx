import Link from "next/link";
import { Layers } from "lucide-react";

export type CollectionCardData = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  count: number;
};

export function CollectionCard({ collection }: { collection: CollectionCardData }) {
  return (
    <Link
      href={"/collections/" + collection.slug}
      className="flex min-h-[140px] flex-col justify-between gap-2 rounded-[16px] border border-line bg-surface p-4 transition-shadow hover:shadow-[var(--shadow-lift)] focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span className="flex items-center gap-2 text-muted">
        <Layers className="size-4" />
        <span className="text-xs font-medium uppercase tracking-wide">{collection.count} tools</span>
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-base font-semibold text-ink">{collection.title}</span>
        {collection.description ? (
          <span className="line-clamp-2 text-sm text-muted">{collection.description}</span>
        ) : null}
      </span>
    </Link>
  );
}
