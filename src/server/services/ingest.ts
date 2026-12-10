import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db";
import {
  categories,
  curatedSources,
  goals,
  ingestRuns,
  repoAliases,
  repoCategories,
  repoGoals,
  repos,
} from "@/server/db/schema";
import { getIngestSettings } from "@/server/services/settings";
import { searchByTopic, type SearchRepo } from "@/server/github/search";
import { enrichRepos, type EnrichedRepo } from "@/server/github/enrich";
import { hardFilter, type FilterRepoInput } from "@/server/github/filters";
import { countImagesAndGifs, detectDemoLink, detectInstallers, excerptReadme } from "@/server/github/features";
import { fetchCuratedSource } from "@/server/github/curated";
import { lastRateLimitRemainingValue } from "@/server/github/client";
import { classifyCandidate, regenerateEditorial, AiBudgetExceededError } from "@/server/ai/classify";
import type { ClassifyInput } from "@/server/ai/classify-input";
import { computeAiScore, momentumScore, popularityScore, usabilityScore } from "@/server/ai/scoring";
import { alertIfBudgetExceeded } from "@/server/ai/usage";
import { sendAlert } from "@/server/jobs/alerts";
import { parseRepoInput } from "@/lib/utils";

type Taxonomy = {
  categories: { slug: string; name: string }[];
  goals: { slug: string; name: string }[];
  categoryIds: Map<string, number>;
  goalIds: Map<string, number>;
};

async function loadTaxonomy(): Promise<Taxonomy> {
  const [categoryRows, goalRows] = await Promise.all([
    db.select({ slug: categories.slug, name: categories.name, id: categories.id }).from(categories).where(eq(categories.isActive, true)),
    db.select({ slug: goals.slug, name: goals.name, id: goals.id }).from(goals).where(eq(goals.isActive, true)),
  ]);
  return {
    categories: categoryRows.map((row) => ({ slug: row.slug, name: row.name })),
    goals: goalRows.map((row) => ({ slug: row.slug, name: row.name })),
    categoryIds: new Map(categoryRows.map((row) => [row.slug, row.id])),
    goalIds: new Map(goalRows.map((row) => [row.slug, row.id])),
  };
}

async function applyTaxonomy(
  repoId: string,
  primarySlug: string | null,
  goalSlugs: string[],
  taxonomy: Taxonomy,
): Promise<void> {
  await db.delete(repoCategories).where(eq(repoCategories.repoId, repoId));
  await db.delete(repoGoals).where(eq(repoGoals.repoId, repoId));
  const primaryId = primarySlug ? taxonomy.categoryIds.get(primarySlug) : undefined;
  if (primaryId != null) {
    await db.insert(repoCategories).values({ repoId, categoryId: primaryId, isPrimary: true });
  }
  for (const slug of goalSlugs) {
    const goalId = taxonomy.goalIds.get(slug);
    if (goalId != null) {
      await db.insert(repoGoals).values({ repoId, goalId });
    }
  }
}

function toFilterInput(enriched: EnrichedRepo): FilterRepoInput {
  return {
    isArchived: enriched.isArchived,
    isFork: enriched.isFork,
    pushedAt: enriched.pushedAt ? new Date(enriched.pushedAt) : null,
    stars: enriched.stars,
    forks: enriched.forks,
    openIssues: enriched.openIssues,
    createdAt: enriched.createdAt ? new Date(enriched.createdAt) : null,
    description: enriched.description,
    topics: enriched.topics,
    readme: enriched.readme,
    licenseSpdx: enriched.licenseSpdx,
  };
}

function buildClassifyInput(enriched: EnrichedRepo, taxonomy: Taxonomy): ClassifyInput {
  const features = countImagesAndGifs(enriched.readme);
  return {
    owner: enriched.owner,
    name: enriched.name,
    description: enriched.description,
    topics: enriched.topics,
    readmeExcerpt: excerptReadme(enriched.readme),
    features: {
      hasInstaller: detectInstallers(enriched.releaseAssets),
      hasDocker: enriched.hasDockerfile || enriched.hasDockerCompose,
      hasDemo: Boolean(detectDemoLink(enriched.readme)),
      imageCount: features.imageCount,
      gifCount: features.gifCount,
    },
    taxonomy,
  };
}

type UpsertOutcome = { action: "new_candidate" | "rejected" | "synced" | "scored"; reason?: string };

/**
 * Insert or update one enriched repo. Applies hard filters, classifies with the
 * fast model, computes the score, and writes the drafted editorial fields plus
 * ai_meta.features. Renames insert a repo_alias row.
 */
async function classifyAndUpsert(enriched: EnrichedRepo, taxonomy: Taxonomy, source: string, options: { minStars: number; pushedWithinDays: number; autoRejectBelow: number }): Promise<UpsertOutcome> {
  const existingRows = await db.select().from(repos).where(eq(repos.githubId, enriched.githubId)).limit(1);
  const existing = existingRows[0];

  if (existing) {
    // Rename handling.
    if (existing.owner !== enriched.owner || existing.name !== enriched.name) {
      await db.insert(repoAliases).values({ oldOwner: existing.owner, oldName: existing.name, repoId: existing.id }).onConflictDoNothing();
    }
    const updates = {
      owner: enriched.owner,
      name: enriched.name,
      description: enriched.description,
      homepageUrl: enriched.homepageUrl,
      language: enriched.language,
      licenseSpdx: enriched.licenseSpdx,
      topics: enriched.topics,
      stars: enriched.stars,
      forks: enriched.forks,
      openIssues: enriched.openIssues,
      isArchived: enriched.isArchived,
      isFork: enriched.isFork,
      ghCreatedAt: enriched.createdAt ? new Date(enriched.createdAt) : existing.ghCreatedAt,
      ghPushedAt: enriched.pushedAt ? new Date(enriched.pushedAt) : existing.ghPushedAt,
      lastSyncedAt: new Date(),
      updatedAt: new Date(),
    };
    await db.update(repos).set(updates).where(eq(repos.id, existing.id));

    // Only score candidates that are still pending; published/approved keep their copy.
    if (existing.status !== "candidate" && existing.status !== "snoozed") {
      return { action: "synced" };
    }
    const input = buildClassifyInput(enriched, taxonomy);
    const ai = await classifyCandidate(input, existing.id);
    if (!ai) return { action: "scored" };
    const features = countImagesAndGifs(enriched.readme);
    const score = computeAiScore({
      consumerAppeal: ai.consumer_appeal,
      visualDemoPotential: ai.visual_demo_potential,
      popularity: popularityScore(enriched.stars),
      momentum: momentumScore(existing.starsDelta30d),
      usability: usabilityScore({ isEndUserTool: ai.is_end_user_tool, hasInstaller: detectInstallers(enriched.releaseAssets), hasDocker: enriched.hasDockerfile || enriched.hasDockerCompose, hasDemo: Boolean(detectDemoLink(enriched.readme)) }),
    });
    await db
      .update(repos)
      .set({
        aiScore: score.toFixed(2),
        aiMeta: { ...(existing.aiMeta as object), features: { ...features, demoUrl: detectDemoLink(enriched.readme) } },
        updatedAt: new Date(),
      })
      .where(eq(repos.id, existing.id));
    return { action: "scored" };
  }

  // New candidate: hard filter first.
  const decision = hardFilter(toFilterInput(enriched), { minStars: options.minStars, pushedWithinDays: options.pushedWithinDays, source: source as "search" | "manual" | "curated" });
  const features = countImagesAndGifs(enriched.readme);
  const aiMeta = {
    source,
    features: {
      hasInstaller: detectInstallers(enriched.releaseAssets),
      hasDocker: enriched.hasDockerfile || enriched.hasDockerCompose,
      hasDemo: Boolean(detectDemoLink(enriched.readme)),
      demoUrl: detectDemoLink(enriched.readme),
      imageCount: features.imageCount,
      gifCount: features.gifCount,
      suspiciousStars: decision.suspiciousStars,
      missingLicense: decision.missingLicense,
    },
  };

  if (decision.reject) {
    await db.insert(repos).values({
      githubId: enriched.githubId,
      owner: enriched.owner,
      name: enriched.name,
      description: enriched.description,
      homepageUrl: enriched.homepageUrl,
      language: enriched.language,
      licenseSpdx: enriched.licenseSpdx,
      topics: enriched.topics,
      stars: enriched.stars,
      forks: enriched.forks,
      openIssues: enriched.openIssues,
      isArchived: enriched.isArchived,
      isFork: enriched.isFork,
      ghCreatedAt: enriched.createdAt ? new Date(enriched.createdAt) : null,
      ghPushedAt: enriched.pushedAt ? new Date(enriched.pushedAt) : null,
      readmeExcerpt: excerptReadme(enriched.readme),
      status: "rejected",
      rejectReason: decision.reason,
      aiMeta,
      lastSyncedAt: new Date(),
    });
    return { action: "rejected", reason: decision.reason ?? undefined };
  }

  const input = buildClassifyInput(enriched, taxonomy);
  const ai = await classifyCandidate(input, null);
  if (!ai) {
    // Leave unscored for manual review.
    await db.insert(repos).values({
      githubId: enriched.githubId,
      owner: enriched.owner,
      name: enriched.name,
      description: enriched.description,
      homepageUrl: enriched.homepageUrl,
      language: enriched.language,
      licenseSpdx: enriched.licenseSpdx,
      topics: enriched.topics,
      stars: enriched.stars,
      forks: enriched.forks,
      openIssues: enriched.openIssues,
      isArchived: enriched.isArchived,
      isFork: enriched.isFork,
      ghCreatedAt: enriched.createdAt ? new Date(enriched.createdAt) : null,
      ghPushedAt: enriched.pushedAt ? new Date(enriched.pushedAt) : null,
      readmeExcerpt: excerptReadme(enriched.readme),
      status: "candidate",
      aiMeta,
      lastSyncedAt: new Date(),
    });
    return { action: "new_candidate" };
  }

  const score = computeAiScore({
    consumerAppeal: ai.consumer_appeal,
    visualDemoPotential: ai.visual_demo_potential,
    popularity: popularityScore(enriched.stars),
    momentum: momentumScore(0),
    usability: usabilityScore({ isEndUserTool: ai.is_end_user_tool, hasInstaller: detectInstallers(enriched.releaseAssets), hasDocker: enriched.hasDockerfile || enriched.hasDockerCompose, hasDemo: Boolean(detectDemoLink(enriched.readme)) }),
  });

  let status: "candidate" | "rejected" = "candidate";
  let rejectReason: string | null = null;
  if (!ai.is_ai_related || !ai.is_end_user_tool) {
    status = "rejected";
    rejectReason = "not_end_user_tool";
  } else if (ai.risk_flags.includes("nsfw") || ai.risk_flags.includes("malware_suspect")) {
    status = "rejected";
    rejectReason = "risk";
  } else if (score < options.autoRejectBelow) {
    status = "rejected";
    rejectReason = "low_score";
  }

  const [inserted] = await db
    .insert(repos)
    .values({
      githubId: enriched.githubId,
      owner: enriched.owner,
      name: enriched.name,
      description: enriched.description,
      homepageUrl: enriched.homepageUrl,
      language: enriched.language,
      licenseSpdx: enriched.licenseSpdx,
      topics: enriched.topics,
      stars: enriched.stars,
      forks: enriched.forks,
      openIssues: enriched.openIssues,
      isArchived: enriched.isArchived,
      isFork: enriched.isFork,
      ghCreatedAt: enriched.createdAt ? new Date(enriched.createdAt) : null,
      ghPushedAt: enriched.pushedAt ? new Date(enriched.pushedAt) : null,
      readmeExcerpt: excerptReadme(enriched.readme),
      hasInstaller: detectInstallers(enriched.releaseAssets),
      hasDocker: enriched.hasDockerfile || enriched.hasDockerCompose,
      status,
      rejectReason,
      aiScore: score.toFixed(2),
      aiMeta: { ...aiMeta, reasoning: ai.reasoning, riskFlags: ai.risk_flags },
      title: ai.title,
      tagline: ai.tagline,
      summary: ai.summary,
      whoFor: ai.who_for,
      whatYouNeed: ai.what_you_need,
      difficulty: ai.difficulty,
      cost: ai.cost,
      needsGpu: ai.needs_gpu,
      platforms: ai.platforms,
      howToSteps: ai.how_to_steps,
      lastSyncedAt: new Date(),
    })
    .returning({ id: repos.id });

  await applyTaxonomy(inserted!.id, ai.primary_category_slug, ai.goal_slugs, taxonomy);

  return status === "rejected" ? { action: "rejected", reason: rejectReason ?? undefined } : { action: "new_candidate" };
}

function errorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 300);
}

/** ingest.run (spec section 13): search + curated -> enrich -> filter -> classify. */
export async function runIngest(): Promise<{ found: number; newCandidates: number; rejected: number }> {
  const settings = await getIngestSettings();
  const taxonomy = await loadTaxonomy();
  const [run] = await db.insert(ingestRuns).values({ source: "ingest.run" }).returning({ id: ingestRuns.id });
  const runId = run!.id;

  let found = 0;
  let newCandidates = 0;
  let rejected = 0;
  const errors: string[] = [];

  try {
    const knownIds = new Set((await db.select({ githubId: repos.githubId }).from(repos)).map((row) => row.githubId));
    const pending = new Map<string, { owner: string; name: string }>();

    for (const topic of settings.topics) {
      try {
        const results = await searchByTopic(topic, {
          minStars: settings.min_stars_search,
          pushedWithinDays: settings.pushed_within_days,
          pagesPerTopic: settings.pages_per_topic,
        });
        for (const repo of results) {
          if (!knownIds.has(repo.githubId)) {
            const key = (repo.owner + "/" + repo.name).toLowerCase();
            if (!pending.has(key)) pending.set(key, { owner: repo.owner, name: repo.name });
          }
        }
      } catch (error) {
        errors.push("search:" + topic + ":" + errorMessage(error));
      }
    }

    const curatedRows = await db.select().from(curatedSources).where(eq(curatedSources.isEnabled, true));
    for (const source of curatedRows) {
      try {
        const links = await fetchCuratedSource(source.url);
        for (const link of links) {
          const key = (link.owner + "/" + link.name).toLowerCase();
          if (!pending.has(key)) pending.set(key, link);
        }
      } catch (error) {
        errors.push("curated:" + source.url + ":" + errorMessage(error));
      }
    }

    const toEnrich = [...pending.values()];
    const enriched = toEnrich.length > 0 ? await enrichRepos(toEnrich) : [];
    found = enriched.length;

    for (const repo of enriched) {
      if (knownIds.has(repo.githubId)) continue;
      try {
        const outcome = await classifyAndUpsert(repo, taxonomy, "search", {
          minStars: settings.min_stars_search,
          pushedWithinDays: settings.pushed_within_days,
          autoRejectBelow: settings.auto_reject_below_score,
        });
        if (outcome.action === "new_candidate") newCandidates += 1;
        else if (outcome.action === "rejected") rejected += 1;
      } catch (error) {
        if (error instanceof AiBudgetExceededError) {
          await sendAlert("AI budget exceeded during ingest", { remaining: String(pending.size) });
          throw error;
        }
        errors.push("enrich:" + repo.owner + "/" + repo.name + ":" + errorMessage(error));
      }
    }
  } finally {
    await db
      .update(ingestRuns)
      .set({
        finishedAt: new Date(),
        found,
        newCandidates,
        rejected,
        rateLimitRemaining: lastRateLimitRemainingValue(),
        errors,
      })
      .where(eq(ingestRuns.id, runId));
  }

  await alertIfBudgetExceeded();
  return { found, newCandidates, rejected };
}

/** ingest.manual (spec 13): enrich and classify specific repo URLs. */
export async function ingestManual(urls: string[]): Promise<{ found: number; newCandidates: number; rejected: number }> {
  const settings = await getIngestSettings();
  const taxonomy = await loadTaxonomy();
  const parsed: { owner: string; name: string }[] = [];
  for (const url of urls) {
    const repo = parseRepoInput(url);
    if (repo) parsed.push(repo);
  }

  let found = 0;
  let newCandidates = 0;
  let rejected = 0;
  const knownIds = new Set((await db.select({ githubId: repos.githubId }).from(repos)).map((row) => row.githubId));

  const enriched = parsed.length > 0 ? await enrichRepos(parsed) : [];
  for (const repo of enriched) {
    found += 1;
    if (knownIds.has(repo.githubId)) continue;
    const outcome = await classifyAndUpsert(repo, taxonomy, "manual", {
      minStars: settings.min_stars_manual,
      pushedWithinDays: settings.pushed_within_days,
      autoRejectBelow: settings.auto_reject_below_score,
    });
    if (outcome.action === "new_candidate") newCandidates += 1;
    else if (outcome.action === "rejected") rejected += 1;
  }

  return { found, newCandidates, rejected };
}

/** Redraft a repo's editorial copy with the writer model (admin Regenerate). */
export async function regenerateRepo(repoId: string): Promise<boolean> {
  const rows = await db.select().from(repos).where(eq(repos.id, repoId)).limit(1);
  const repo = rows[0];
  if (!repo) return false;
  const taxonomy = await loadTaxonomy();
  const output = await regenerateEditorial(
    {
      owner: repo.owner,
      name: repo.name,
      description: repo.description,
      topics: repo.topics,
      readmeExcerpt: repo.readmeExcerpt,
      features: { hasInstaller: repo.hasInstaller, hasDocker: repo.hasDocker, hasDemo: Boolean(repo.demoUrl), imageCount: 0, gifCount: 0 },
      taxonomy,
    },
    repo.id,
  );
  if (!output) return false;
  await db
    .update(repos)
    .set({
      title: output.title,
      tagline: output.tagline,
      summary: output.summary,
      whoFor: output.who_for,
      whatYouNeed: output.what_you_need,
      howToSteps: output.how_to_steps,
      aiMeta: { ...(repo.aiMeta as object), reasoning: output.reasoning },
      updatedAt: new Date(),
    })
    .where(eq(repos.id, repo.id));
  return true;
}

