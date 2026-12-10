import type { Metadata } from "next";
import { getHomeData } from "@/server/services/repos";
import { getCurrentUser } from "@/server/auth/session";
import { getHomepageSettings } from "@/server/services/settings";
import { HeroSearch } from "@/components/catalog/hero-search";
import { Rail } from "@/components/video/rail";
import { brand } from "@/config/brand";
import { absoluteUrl } from "@/lib/utils";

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

/**
 * Phase 1 home: two rails only. Goals, collections, categories, staff picks
 * and "newly added" return once the catalog is large enough to make them
 * useful; the settings row still carries those keys but they are not rendered
 * here (see docs/DECISIONS.md).
 */
export default async function HomePage() {
  const userId = (await getCurrentUser())?.id ?? null;
  const [data, homepage] = await Promise.all([getHomeData(userId), getHomepageSettings()]);

  const heroHeadline = homepage.heroHeadline || brand.tagline;
  const heroSubline = homepage.heroSubline || brand.subline;

  // Visibility is opt-out: a key missing from the stored settings (fresh
  // install, or a row written before top_rated existed) is visible.
  const hidden = new Set(homepage.sections.filter((section) => !section.visible).map((section) => section.key));

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8">
      <section className="flex flex-col items-center gap-4 py-8 text-center sm:py-14">
        {/* `text-wrap` overrides the global balanced wrapping on headings:
            balance split this headline as "GitHub repos explained" /
            "in 60 seconds…", orphaning the preposition. Greedy wrapping keeps
            "in" on the first line at every width. */}
        <h1 className="max-w-3xl text-wrap text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
          {heroHeadline}
        </h1>
        <p className="max-w-xl text-pretty text-muted sm:text-lg">{heroSubline}</p>
        <HeroSearch />
      </section>

      {data.trending.length > 0 && !hidden.has("trending") ? (
        <Section title="Trending today">
          <Rail items={data.trending} label="Trending today" />
        </Section>
      ) : null}

      {data.topRated.length > 0 && !hidden.has("top_rated") ? (
        <Section title="Top rated">
          <Rail items={data.topRated} label="Top rated" />
        </Section>
      ) : null}
    </div>
  );
}
