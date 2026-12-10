import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCollectionDetail } from "@/server/services/repos";
import { getCurrentUser } from "@/server/auth/session";
import { ListingPage } from "@/components/catalog/listing-page";
import { buildMetadata } from "@/lib/seo";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const userId = (await getCurrentUser())?.id ?? null;
  const detail = await getCollectionDetail(slug, userId);
  if (!detail) return buildMetadata({ title: "Not found", path: "/collections/" + slug, noindex: true });
  return buildMetadata({
    title: detail.collection.title,
    description: detail.collection.description ?? undefined,
    path: "/collections/" + slug,
    image: "/api/og/list/" + detail.collection.id,
  });
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = (await getCurrentUser())?.id ?? null;
  const detail = await getCollectionDetail(slug, userId);
  if (!detail) notFound();

  return (
    <ListingPage
      breadcrumbLabel="Collections"
      breadcrumbHref="/collections"
      heading={detail.collection.title}
      description={detail.collection.description}
      items={detail.items.map((entry) => entry.card)}
      emptyTitle="This collection is empty"
      emptyDescription="More tools will be added to this collection soon."
    />
  );
}
