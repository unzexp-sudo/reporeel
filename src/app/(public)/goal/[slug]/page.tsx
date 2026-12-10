import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getGoalBySlug, listRepos } from "@/server/services/repos";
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
  const goal = await getGoalBySlug(slug);
  if (!goal) return buildMetadata({ title: "Not found", path: "/goal/" + slug, noindex: true });
  return buildMetadata({
    title: goal.name,
    description: goal.description ?? undefined,
    path: "/goal/" + slug,
  });
}

export default async function GoalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const goal = await getGoalBySlug(slug);
  if (!goal) notFound();
  const userId = (await getCurrentUser())?.id ?? null;
  const page = await listRepos({ goal: slug, userId, limit: 48 });

  return (
    <ListingPage
      breadcrumbLabel="Goals"
      heading={goal.emoji ? goal.emoji + " " + goal.name : goal.name}
      description={goal.description}
      items={page.items}
    />
  );
}
