import type { Metadata } from "next";
import { searchRepos } from "@/server/services/repos";
import { getCurrentUser } from "@/server/auth/session";
import { VideoGrid } from "@/components/video/video-grid";
import { EmptyState } from "@/components/ui/empty-state";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Search",
  path: "/search",
  noindex: true,
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const sp = await searchParams;
  const term = (typeof sp.q === "string" ? sp.q : "").trim();
  const userId = (await getCurrentUser())?.id ?? null;
  const results = term ? await searchRepos(term, 48, userId) : [];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6">
      <h1 className="mb-4 text-2xl font-semibold text-ink">Search</h1>
      {term ? (
        <>
          <p className="mb-5 text-sm text-muted">
            Results for <span className="font-medium text-ink">&ldquo;{term}&rdquo;</span>
          </p>
          {results.length > 0 ? (
            <VideoGrid items={results} />
          ) : (
            <EmptyState
              emoji="🔍"
              title="No matches"
              description="Try a different tool name, tagline or topic."
            />
          )}
        </>
      ) : (
        <EmptyState
          emoji="🔍"
          title="Search tools"
          description="Find an AI tool by name, tagline or topic."
        />
      )}
    </div>
  );
}
