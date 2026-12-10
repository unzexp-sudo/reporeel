import Link from "next/link";
import { Lock, Globe } from "lucide-react";
import { Card } from "@/components/ui/card";

export type ListCardData = {
  id: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  itemCount: number;
};

export function ListCard({ list }: { list: ListCardData }) {
  return (
    <Link href={`/lists/${list.id}`} className="block">
      <Card className="flex h-full min-h-28 flex-col justify-between gap-2 p-4 transition-shadow hover:shadow-[var(--shadow-pop)]">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-base font-semibold text-ink">{list.title}</h3>
          {list.isPublic ? (
            <Globe className="size-4 shrink-0 text-muted" aria-label="Public" />
          ) : (
            <Lock className="size-4 shrink-0 text-muted" aria-label="Private" />
          )}
        </div>
        {list.description ? (
          <p className="line-clamp-2 text-sm text-muted">{list.description}</p>
        ) : null}
        <p className="text-xs text-muted">
          {list.itemCount} {list.itemCount === 1 ? "tool" : "tools"}
        </p>
      </Card>
    </Link>
  );
}
