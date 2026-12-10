import type { Metadata } from "next";
import { FeedClient } from "@/components/catalog/feed-client";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Feed",
  description: "A full-screen feed of 25-second explainers for the best open-source AI tools.",
  path: "/feed",
});

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const sp = await searchParams;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  return <FeedClient category={category} />;
}
