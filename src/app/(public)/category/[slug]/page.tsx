import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategoryBySlug, listRepos } from "@/server/services/repos";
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
  const category = await getCategoryBySlug(slug);
  if (!category) return buildMetadata({ title: "Not found", path: "/category/" + slug, noindex: true });
  return buildMetadata({
    title: category.name,
    description: category.description ?? undefined,
    path: "/category/" + slug,
  });
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  const userId = (await getCurrentUser())?.id ?? null;
  const page = await listRepos({ category: slug, userId, limit: 48 });

  return (
    <ListingPage
      breadcrumbLabel="Categories"
      heading={category.name}
      description={category.description}
      items={page.items}
    />
  );
}
