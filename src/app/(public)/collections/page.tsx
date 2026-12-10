import type { Metadata } from "next";
import { getPublishedCollections } from "@/server/services/repos";
import { CollectionCard } from "@/components/catalog/collection-card";
import { EmptyState } from "@/components/ui/empty-state";
import { buildMetadata } from "@/lib/seo";

// Data comes from Postgres, which is not reachable from `next build` in CI or
// on Railway, so this page renders per request instead of being prerendered.
// The query is cheap and the collection cards are the only output.
export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Collections",
  description: "Curated sets of AI tools to start with, from no-code picks to local and private AI.",
  path: "/collections",
});

export default async function CollectionsPage() {
  const collections = await getPublishedCollections();

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6">
      <h1 className="mb-2 text-2xl font-semibold text-ink">Collections</h1>
      <p className="mb-6 max-w-2xl text-sm text-muted">
        Hand-picked sets of tools to help you get started fast.
      </p>
      {collections.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} />
          ))}
        </div>
      ) : (
        <EmptyState emoji="🗂️" title="No collections yet" description="Curated collections are on the way." />
      )}
    </div>
  );
}
