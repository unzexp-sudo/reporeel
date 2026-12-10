import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, GitFork, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Player } from "@/components/video/player";
import { Rail } from "@/components/video/rail";
import { RepoBadges } from "@/components/repo/repo-badges";
import { StatPill } from "@/components/repo/stat-pill";
import { RepoActionBar } from "@/components/repo/repo-actions";
import { resolveRepoRoute, type RepoRouteResult } from "@/server/services/repos";
import { getCurrentUser } from "@/server/auth/session";
import { isReservedSlug } from "@/config/reserved-slugs";
import {
  buildMetadata,
  repoDisplayTitle,
  repoDisplayDescription,
  repoJsonLd,
} from "@/lib/seo";
import { absoluteUrl, formatCount } from "@/lib/utils";

/** Canonical path for a repo, using /r/ for reserved-slug owners (spec §5). */
export function repoHref(owner: string, name: string): string {
  return (isReservedSlug(owner) ? "/r/" : "/") + owner + "/" + name;
}

const getUserId = cache(async () => (await getCurrentUser())?.id ?? null);
const getRoute = cache(async (owner: string, name: string) =>
  resolveRepoRoute(owner, name, await getUserId()),
);

/** Cached route resolution shared by generateMetadata and the page render. */
export async function resolveRepoPage(owner: string, name: string) {
  return getRoute(owner, name);
}

export async function repoPageMetadata(owner: string, name: string): Promise<Metadata> {
  const result = await getRoute(owner, name);
  const path = repoHref(owner, name);

  if (result.kind === "published") {
    const { repo } = result.data;
    const title = repoDisplayTitle(repo);
    const image = absoluteUrl("/api/og/repo/" + owner + "/" + name);
    return buildMetadata({
      title,
      description: repoDisplayDescription(repo) || undefined,
      path,
      image,
    });
  }

  if (result.kind === "coming_soon") {
    return buildMetadata({
      title: repoDisplayTitle(result.repo),
      description: repoDisplayDescription(result.repo) || undefined,
      path,
      noindex: true,
    });
  }

  if (result.kind === "github") {
    return buildMetadata({
      title: result.info.owner + "/" + result.info.name,
      description: result.info.description ?? undefined,
      path,
      noindex: true,
    });
  }

  return buildMetadata({ title: "Not found", path, noindex: true });
}

function JsonLd({ data }: { data: object[] }) {
  const html = JSON.stringify(data).replace(/</g, "\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink">
      {children}
    </span>
  );
}

export function RepoPageView({ result }: { result: RepoRouteResult }) {
  if (result.kind === "not_found" || result.kind === "redirect") {
    return null; // The page handles redirect/404.
  }

  if (result.kind === "github") {
    const info = result.info;
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <div className="flex flex-col gap-4 rounded-[16px] border border-line bg-surface p-6">
          <div>
            <h1 className="text-2xl font-semibold text-ink">{info.owner}/{info.name}</h1>
            <p className="mt-2 text-sm text-muted">
              {info.description ?? "This public GitHub repository is not in the catalog yet."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-muted">
            <Badge variant="default">{formatCount(info.stars)} ★</Badge>
            {info.language ? <Badge variant="outline">{info.language}</Badge> : null}
            {info.license ? <Badge variant="outline">{info.license}</Badge> : null}
          </div>
          <div>
            <Button asChild>
              <Link href={"/request?repo=" + encodeURIComponent(info.owner + "/" + info.name)}>
                Request a video
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (result.kind === "coming_soon") {
    const repo = result.repo;
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <div className="flex flex-col gap-5 rounded-[16px] border border-line bg-surface p-6">
          <div>
            <p className="font-mono text-sm text-muted">{repo.owner}/{repo.name}</p>
            <h1 className="mt-1 text-3xl font-semibold text-ink">{repoDisplayTitle(repo)}</h1>
            {repo.tagline ? <p className="mt-2 text-muted">{repo.tagline}</p> : null}
          </div>
          <RepoBadges repo={repo} />
          {repo.summary || repo.description ? (
            <p className="text-sm text-muted">{repo.summary ?? repo.description}</p>
          ) : null}
          <div className="flex flex-col items-start gap-3 rounded-[16px] border border-dashed border-line bg-surface-2 p-5">
            <span className="text-lg">🎬</span>
            <h2 className="text-lg font-semibold text-ink">Video coming soon</h2>
            <p className="text-sm text-muted">
              We are working on an explainer for this tool. Request it to move it up the queue.
            </p>
            <Button asChild>
              <Link href={"/request?repo=" + encodeURIComponent(repo.owner + "/" + repo.name)}>
                Request / upvote
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const { data } = result;
  const { repo, media, categories, goals, alternatives, related, isSaved, saveCount, video } = data;
  const primaryCategory = categories.find((category) => category.isPrimary) ?? categories[0];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6">
      <JsonLd data={repoJsonLd(repo, media, video?.durationMs ?? null)} />

      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        {primaryCategory ? (
          <>
            <Link href={"/category/" + primaryCategory.slug} className="hover:text-ink">
              {primaryCategory.name}
            </Link>
            <span aria-hidden="true">/</span>
          </>
        ) : null}
        <span className="text-ink">{repoDisplayTitle(repo)}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[420px_1fr]">
        <div>
          {media.play720 ? (
            <Player
              src={media.play720}
              poster={media.poster}
              captions={media.captions}
              title={repoDisplayTitle(repo)}
              videoId={video?.id}
            />
          ) : (
            <div className="mx-auto grid aspect-reel w-full max-w-[420px] place-items-center rounded-[16px] border border-line bg-surface-2 text-muted">
              Video coming soon
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <header>
            <p className="font-mono text-sm text-muted">{repo.owner}/{repo.name}</p>
            <h1 className="mt-1 text-3xl font-semibold text-ink">{repoDisplayTitle(repo)}</h1>
            {repo.tagline ? <p className="mt-2 text-muted">{repo.tagline}</p> : null}
          </header>

          <RepoBadges repo={repo} />

          <div className="flex flex-wrap gap-2">
            <StatPill
              label={repo.starsDelta7d > 0 ? "Stars · +" + formatCount(repo.starsDelta7d) + " wk" : "Stars"}
              value={formatCount(repo.stars)}
              icon={<Star className="fill-current" />}
            />
            <StatPill label="Forks" value={formatCount(repo.forks)} icon={<GitFork />} />
            <StatPill label="Saves" value={formatCount(saveCount)} icon={<Bookmark />} />
          </div>

          {repo.summary || repo.description ? (
            <p className="text-sm text-muted">{repo.summary ?? repo.description}</p>
          ) : null}

          {repo.whatYouNeed.length > 0 ? (
            <section aria-labelledby="what-you-need">
              <h2 id="what-you-need" className="mb-2 text-sm font-semibold text-ink">
                What you need
              </h2>
              <div className="flex flex-wrap gap-2">
                {repo.whatYouNeed.map((need) => (
                  <Chip key={need}>{need}</Chip>
                ))}
              </div>
            </section>
          ) : null}

          {repo.howToSteps.length > 0 ? (
            <section aria-labelledby="how-to-use">
              <h2 id="how-to-use" className="mb-2 text-sm font-semibold text-ink">
                How to use it
              </h2>
              <ol className="flex flex-col gap-3">
                {repo.howToSteps.slice(0, 3).map((step, index) => (
                  <li key={index} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                      {index + 1}
                    </span>
                    <span className="flex flex-col">
                      <span className="text-sm font-medium text-ink">{step.title}</span>
                      <span className="text-sm text-muted">{step.body}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {repo.whoFor.length > 0 ? (
            <section aria-labelledby="good-for">
              <h2 id="good-for" className="mb-2 text-sm font-semibold text-ink">
                Good for
              </h2>
              <div className="flex flex-wrap gap-2">
                {repo.whoFor.map((who) => (
                  <Chip key={who}>{who}</Chip>
                ))}
              </div>
            </section>
          ) : null}

          {goals.length > 0 ? (
            <section aria-labelledby="goals">
              <h2 id="goals" className="mb-2 text-sm font-semibold text-ink">
                Goals
              </h2>
              <div className="flex flex-wrap gap-2">
                {goals.map((goal) => (
                  <Link key={goal.id} href={"/goal/" + goal.slug}>
                    <Chip>
                      {goal.emoji ? <span className="mr-1">{goal.emoji}</span> : null}
                      {goal.name}
                    </Chip>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>

      {alternatives.length > 0 ? (
        <section className="mt-10" aria-labelledby="alternatives">
          <h2 id="alternatives" className="mb-3 text-lg font-semibold text-ink">
            Alternatives
          </h2>
          <Rail items={alternatives} label="Alternative tools" />
        </section>
      ) : null}

      {related.length > 0 ? (
        <section className="mt-10" aria-labelledby="related">
          <h2 id="related" className="mb-3 text-lg font-semibold text-ink">
            Related
          </h2>
          <Rail items={related} label="Related tools" />
        </section>
      ) : null}

      <RepoActionBar
        repoId={repo.id}
        owner={repo.owner}
        name={repo.name}
        title={repoDisplayTitle(repo)}
        initialSaved={isSaved}
        demoUrl={repo.demoUrl}
      />
    </div>
  );
}
