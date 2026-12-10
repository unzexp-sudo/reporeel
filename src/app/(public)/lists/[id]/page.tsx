import { notFound } from "next/navigation";
import { Lock, Globe, ImageDown } from "lucide-react";
import { getCurrentUser } from "@/server/auth/session";
import { getList } from "@/server/services/lists";
import { RepoTile } from "@/components/list/repo-tile";
import { ReorderList } from "@/components/list/reorder-list";
import { ShareButton } from "@/components/share/share-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { publicConfig } from "@/lib/env";
import { DeleteListButton } from "./delete-list-button";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const list = await getList(id, null);
  return { title: list?.title ?? "List" };
}

export default async function ListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await getCurrentUser();
  const list = await getList(id, viewer?.id ?? null);
  if (!list) notFound();

  const shareUrl = new URL(`/lists/${list.id}`, publicConfig.siteUrl).toString();
  const reorderItems = list.items.map((item) => ({
    repoId: item.card.id,
    title: item.card.title,
    posterSmUrl: item.card.posterSmUrl,
  }));

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-ink">{list.title}</h1>
            {list.isPublic ? (
              <Badge variant="outline">
                <Globe className="size-3" /> Public
              </Badge>
            ) : (
              <Badge variant="outline">
                <Lock className="size-3" /> Private
              </Badge>
            )}
          </div>
          {list.description ? (
            <p className="max-w-2xl text-sm text-muted">{list.description}</p>
          ) : null}
          <p className="mt-1 text-sm text-muted">
            {list.itemCount} {list.itemCount === 1 ? "tool" : "tools"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={`/api/share-image/list/${list.id}`}>
              <ImageDown className="size-4" /> Story image
            </a>
          </Button>
          <ShareButton url={shareUrl} title={list.title} />
          {list.isOwner ? <DeleteListButton listId={list.id} /> : null}
        </div>
      </div>

      {list.items.length === 0 ? (
        <EmptyState
          emoji="📚"
          title="This list is empty"
          description="Add tools from a repo page to start building it."
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.items.map((item) => (
            <div key={item.card.id} className="flex flex-col gap-2">
              <RepoTile repo={item.card} />
              {item.note ? <p className="px-0.5 text-xs text-muted">{item.note}</p> : null}
            </div>
          ))}
        </div>
      )}

      {list.isOwner && list.items.length > 1 ? (
        <section className="mt-10 max-w-xl">
          <h2 className="mb-3 text-lg font-semibold text-ink">Reorder</h2>
          <ReorderList listId={list.id} items={reorderItems} />
        </section>
      ) : null}
    </div>
  );
}
