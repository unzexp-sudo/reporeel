"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { VideoGrid } from "@/components/video/video-grid";
import { FilterSheet } from "@/components/catalog/filter-sheet";
import { EXPLORE_SORTS, EXPLORE_TABS, TOP_WINDOWS, type ExploreFilters } from "@/lib/validators/repo";
import type { RepoCard } from "@/lib/validators/repo";
import { cn } from "@/lib/utils";

export type ExploreTaxonomy = {
  categories: { slug: string; name: string }[];
  goals: { slug: string; name: string; emoji: string | null }[];
};

type ExploreClientProps = {
  initialItems: RepoCard[];
  initialNextCursor: string | null;
  filters: ExploreFilters;
  taxonomy: ExploreTaxonomy;
};

const TAB_LABELS: Record<(typeof EXPLORE_TABS)[number], string> = {
  trending: "Trending",
  new: "New",
  top: "Top",
  try: "Try it",
};

const SORT_LABELS: Record<(typeof EXPLORE_SORTS)[number], string> = {
  trending: "Trending",
  newest: "Newest",
  stars: "Stars",
  saves: "Most saved",
};

const WINDOW_LABELS: Record<(typeof TOP_WINDOWS)[number], string> = {
  "7d": "7 days",
  "30d": "30 days",
  all: "All time",
};

function serializeFilters(filters: ExploreFilters, params: URLSearchParams) {
  if (filters.tab && filters.tab !== "trending") params.set("tab", filters.tab);
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.window && filters.window !== "all") params.set("window", filters.window);
  if (filters.category) params.set("category", filters.category);
  if (filters.goal) params.set("goal", filters.goal);
  if (filters.q) params.set("q", filters.q);
  if (filters.gpu && filters.gpu !== "any") params.set("gpu", filters.gpu);
  if (filters.license && filters.license !== "any") params.set("license", filters.license);
  for (const d of filters.difficulty ?? []) params.append("difficulty", d);
  for (const c of filters.cost ?? []) params.append("cost", c);
  for (const p of filters.platform ?? []) params.append("platform", p);
}

export function ExploreClient({
  initialItems,
  initialNextCursor,
  filters,
  taxonomy,
}: ExploreClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [items, setItems] = useState<RepoCard[]>(initialItems);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [q, setQ] = useState(filters.q ?? "");

  function apply(overrides: Partial<ExploreFilters>) {
    const merged: ExploreFilters = { ...filters, ...overrides };
    const params = new URLSearchParams();
    serializeFilters(merged, params);
    const qs = params.toString();
    router.replace(qs ? pathname + "?" + qs : pathname, { scroll: false });
  }

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams();
      serializeFilters(filters, params);
      params.set("cursor", nextCursor);
      params.set("limit", "24");
      const response = await fetch("/api/repos?" + params.toString());
      if (!response.ok) return;
      const data = (await response.json()) as { items: RepoCard[]; nextCursor: string | null };
      setItems((prev) => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    } catch {
      // Network errors leave the current page intact.
    } finally {
      setLoadingMore(false);
    }
  }

  const effectiveSort =
    filters.sort ?? (filters.tab === "new" ? "newest" : filters.tab === "top" ? "stars" : "trending");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label="Explore tabs"
          className="inline-flex h-11 items-center gap-1 self-start rounded-full border border-line bg-surface-2 p-1"
        >
          {EXPLORE_TABS.map((tab) => (
            <button
              key={tab}
              role="tab"
              type="button"
              aria-selected={filters.tab === tab}
              onClick={() => apply({ tab, sort: undefined, window: undefined })}
              className={cn(
                "inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors",
                filters.tab === tab ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
              )}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <form
            role="search"
            className="relative flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              apply({ q: q.trim() || undefined });
            }}
          >
            <label htmlFor="explore-q" className="sr-only">
              Search tools
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              id="explore-q"
              type="search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search tools"
              className="h-11 w-full rounded-[10px] border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            />
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-[150px]">
              <Select value={effectiveSort} onValueChange={(value) => apply({ sort: value as ExploreFilters["sort"] })}>
                <SelectTrigger aria-label="Sort">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXPLORE_SORTS.map((sort) => (
                    <SelectItem key={sort} value={sort}>
                      {SORT_LABELS[sort]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {filters.tab === "top" ? (
              <div className="w-[130px]">
                <Select value={filters.window} onValueChange={(value) => apply({ window: value as ExploreFilters["window"] })}>
                  <SelectTrigger aria-label="Window">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TOP_WINDOWS.map((window) => (
                      <SelectItem key={window} value={window}>
                        {WINDOW_LABELS[window]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="w-[160px]">
              <Select
                value={filters.category ?? "all"}
                onValueChange={(value) => apply({ category: value === "all" ? undefined : value })}
              >
                <SelectTrigger aria-label="Category">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {taxonomy.categories.map((category) => (
                    <SelectItem key={category.slug} value={category.slug}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-[160px]">
              <Select
                value={filters.goal ?? "all"}
                onValueChange={(value) => apply({ goal: value === "all" ? undefined : value })}
              >
                <SelectTrigger aria-label="Goal">
                  <SelectValue placeholder="All goals" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All goals</SelectItem>
                  {taxonomy.goals.map((goal) => (
                    <SelectItem key={goal.slug} value={goal.slug}>
                      {goal.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button variant="outline" onClick={() => setSheetOpen(true)}>
              <SlidersHorizontal className="size-4" /> Filters
            </Button>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          emoji="🔍"
          title="No tools match"
          description="Try different filters, or clear them to see everything."
          action={
            <Button variant="outline" onClick={() => apply({ q: undefined, category: undefined, goal: undefined, difficulty: undefined, cost: undefined, platform: undefined, gpu: "any", license: "any", sort: undefined, window: undefined })}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <VideoGrid items={items} />
          {nextCursor ? (
            <div className="flex justify-center pt-2">
              <Button variant="outline" onClick={loadMore} disabled={loadingMore} className="min-w-44">
                {loadingMore ? <Loader2 className="size-4 animate-spin" /> : null}
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}

      <FilterSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        filters={filters}
        onChange={(overrides) => apply(overrides)}
      />
    </div>
  );
}
