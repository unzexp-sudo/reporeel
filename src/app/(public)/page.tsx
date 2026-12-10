import type { Metadata } from "next";
import { getHomeData } from "@/server/services/repos";
import { getCurrentUser } from "@/server/auth/session";
import { getHomepageSettings } from "@/server/services/settings";
import { HeroSearch } from "@/components/catalog/hero-search";
import { Rail } from "@/components/video/rail";
import { GoalChip } from "@/components/catalog/goal-chip";
import { CollectionCard } from "@/components/catalog/collection-card";
import { CategoryTile } from "@/components/catalog/category-tile";
import { brand } from "@/config/brand";
import { absoluteUrl } from "@/lib/utils";
import type { HomepageSection } from "@/config/settings-defaults";

// The home page personalises saved/liked state per visitor and reads Postgres,
// so it renders per request rather than being prerendered during `next build`
// (the build environment has no database access).
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return {
    alternates: { canonical: absoluteUrl("/") },
    openGraph: {
      type: "website",
      siteName: brand.name,
      title: brand.name,
      description: brand.description,
      url: absoluteUrl("/"),
    },
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-lg font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

export default async function HomePage() {
  const userId = (await getCurrentUser())?.id ?? null;
  const [data, homepage] = await Promise.all([getHomeData(userId), getHomepageSettings()]);

  const heroHeadline = homepage.heroHeadline || brand.tagline;
  const heroSubline = homepage.heroSubline || brand.subline;

  const sectionMap: Record<HomepageSection["key"], React.ReactNode> = {
    trending: data.trending.length > 0 && (
      <Section key="trending" title="Trending today">
        <Rail items={data.trending} label="Trending today" />
      </Section>
    ),
    goals: data.goals.length > 0 && (
      <Section key="goals" title="Browse by goal">
        <div className="flex flex-wrap gap-2">
          {data.goals.map((goal) => (
            <GoalChip key={goal.slug} goal={{ slug: goal.slug, name: goal.name, emoji: goal.emoji }} />
          ))}
        </div>
      </Section>
    ),
    staff_picks: data.staffPicks.length > 0 && (
      <Section key="staff_picks" title="Staff picks">
        <Rail items={data.staffPicks} label="Staff picks" />
      </Section>
    ),
    new: data.newest.length > 0 && (
      <Section key="new" title="Newly added">
        <Rail items={data.newest} label="Newly added" />
      </Section>
    ),
    collections: data.collections.length > 0 && (
      <Section key="collections" title="Collections">
        <div className="grid gap-4 sm:grid-cols-3">
          {data.collections.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} />
          ))}
        </div>
      </Section>
    ),
    categories: data.categories.length > 0 && (
      <Section key="categories" title="Categories">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.categories.map((category) => (
            <CategoryTile
              key={category.slug}
              category={{
                slug: category.slug,
                name: category.name,
                description: category.description,
                icon: category.icon,
                color: category.color,
              }}
            />
          ))}
        </div>
      </Section>
    ),
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8">
      <section className="flex flex-col items-center gap-4 py-8 text-center sm:py-14">
        <h1 className="max-w-2xl text-balance text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
          {heroHeadline}
        </h1>
        <p className="max-w-xl text-pretty text-muted sm:text-lg">{heroSubline}</p>
        <HeroSearch />
      </section>

      {homepage.sections.filter((section) => section.visible).map((section) => sectionMap[section.key])}
    </div>
  );
}
