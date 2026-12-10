import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { randomUUID } from "node:crypto";
import { mkdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/server/db";
import {
  categories,
  collectionItems,
  collections,
  goals,
  repoCategories,
  repoGoals,
  repoStatsDaily,
  repos,
  siteSettings,
  starSnapshots,
  videos,
} from "@/server/db/schema";
import { SEED_CATEGORIES, SEED_GOALS } from "@/config/taxonomy-seed";
import { GLOBAL_DEFAULTS } from "@/config/settings-defaults";
import { ffmpegAvailable, runFfmpeg } from "@/server/media/ffmpeg";
import { ensureWatermarkFiles, produceRenditions, type ProducedRendition } from "@/server/media/renditions";
import { mediaDriver, putObject, putObjectFromFile } from "@/server/media/storage";
import { recomputeTrendingScores } from "@/server/services/trending";
import { FIXTURE_REPOS, buildPosterSvg, githubIdFor } from "./fixtures";

const CATEGORY_COLORS = new Map(SEED_CATEGORIES.map((category) => [category.slug, category.color]));

function toDayString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Deterministic PRNG so stats/snapshots are stable across seed runs. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function seedTaxonomy(): Promise<void> {
  for (const category of SEED_CATEGORIES) {
    await db
      .insert(categories)
      .values({ ...category, isActive: true })
      .onConflictDoUpdate({
        target: categories.slug,
        set: {
          name: category.name,
          description: category.description,
          icon: category.icon,
          color: category.color,
          sort: category.sort,
        },
      });
  }
  for (const goal of SEED_GOALS) {
    await db
      .insert(goals)
      .values({ ...goal, isActive: true })
      .onConflictDoUpdate({
        target: goals.slug,
        set: {
          name: goal.name,
          emoji: goal.emoji,
          description: goal.description,
          sort: goal.sort,
        },
      });
  }
  console.log("[seed] taxonomy seeded:", SEED_CATEGORIES.length, "categories,", SEED_GOALS.length, "goals");
}

async function seedSettings(): Promise<void> {
  const entries: [string, unknown][] = [
    ["homepage", GLOBAL_DEFAULTS.homepage],
    ["ingest", GLOBAL_DEFAULTS.ingest],
    ["flags", GLOBAL_DEFAULTS.flags],
    ["brand_overrides", GLOBAL_DEFAULTS.brandOverrides],
  ];
  for (const [key, value] of entries) {
    await db
      .insert(siteSettings)
      .values({ key, value: value as never, updatedAt: new Date() })
      .onConflictDoUpdate({ target: siteSettings.key, set: { value: value as never, updatedAt: new Date() } });
  }
  console.log("[seed] site_settings seeded:", entries.length, "keys");
}

type CanonicalMedia = {
  sourcePath: string;
  renditions: ProducedRendition[];
  play720Size: number;
  durationMs: number;
};

/** Generate one test-pattern source and its playable renditions to share. */
async function generateCanonicalMedia(workDir: string): Promise<CanonicalMedia> {
  if (!ffmpegAvailable()) {
    throw new Error("ffmpeg is required to seed fixtures (install it or point PATH at Homebrew).");
  }
  await ensureWatermarkFiles();
  await mkdir(workDir, { recursive: true });
  const sourcePath = join(workDir, "source.mp4");
  await runFfmpeg([
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=720x1280:rate=24",
    "-t",
    "2.5",
    "-c:v",
    "libx264",
    "-profile:v",
    "main",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    sourcePath,
  ]);
  const { renditions } = await produceRenditions(sourcePath, workDir, {
    videoId: "canonical",
    posterTimeMs: 1000,
    width: 720,
    height: 1280,
  });
  const playable = renditions.filter(
    (rendition) =>
      rendition.kind === "play720" ||
      rendition.kind === "play480" ||
      rendition.kind === "preview" ||
      rendition.kind === "download",
  );
  const play720Size = (await stat(join(workDir, "play_720.mp4"))).size;
  return { sourcePath, renditions: playable, play720Size, durationMs: 2500 };
}

async function renderPosters(videoId: string, title: string, subtitle: string, accent: string): Promise<{ poster: string; posterSm: string }> {
  const svg = buildPosterSvg(title, subtitle, accent);
  const poster = await sharp(svg).webp({ quality: 80 }).toBuffer();
  const posterSm = await sharp(svg).resize(360, 640).webp({ quality: 80 }).toBuffer();
  const posterKey = "videos/" + videoId + "/poster.webp";
  const posterSmKey = "videos/" + videoId + "/poster_sm.webp";
  await putObject(posterKey, poster, "image/webp");
  await putObject(posterSmKey, posterSm, "image/webp");
  return { poster: posterKey, posterSm: posterSmKey };
}

async function seedRepos(
  canonical: CanonicalMedia,
  existing: Set<number>,
  repoIdByFullName: Map<string, string>,
): Promise<number> {
  let inserted = 0;
  for (let i = 0; i < FIXTURE_REPOS.length; i += 1) {
    const fixture = FIXTURE_REPOS[i]!;
    const githubId = githubIdFor(fixture.owner, fixture.name);
    if (existing.has(githubId)) continue;

    const now = Date.now();
    const publishedAt = new Date(now - i * 1.25 * 86400000);
    const dailyGain = Math.max(1, Math.round(fixture.starsDelta7d / 7));
    const starsDelta30d = dailyGain * 30;
    const accent = CATEGORY_COLORS.get(fixture.primaryCategory) ?? "#6D5EF5";

    const [insertedRepo] = await db
      .insert(repos)
      .values({
        githubId,
        owner: fixture.owner,
        name: fixture.name,
        description: fixture.description,
        homepageUrl: fixture.homepage,
        language: fixture.language,
        licenseSpdx: fixture.licenseSpdx,
        topics: fixture.topics,
        stars: fixture.stars,
        forks: fixture.forks,
        openIssues: Math.max(1, Math.round(fixture.forks / 12)),
        isArchived: false,
        isFork: false,
        ghCreatedAt: new Date(now - (200 + i * 30) * 86400000),
        ghPushedAt: new Date(now - (i % 12) * 86400000),
        readmeExcerpt: fixture.summary,
        hasInstaller: fixture.platforms.includes("windows") || fixture.platforms.includes("mac"),
        hasDocker: fixture.platforms.includes("docker"),
        title: fixture.title,
        tagline: fixture.tagline,
        summary: fixture.summary,
        whoFor: fixture.whoFor,
        whatYouNeed: fixture.whatYouNeed,
        difficulty: fixture.difficulty,
        cost: fixture.cost,
        needsGpu: fixture.needsGpu,
        platforms: fixture.platforms,
        demoUrl: fixture.demoUrl,
        howToSteps: fixture.howToSteps,
        status: "published",
        featuredRank: fixture.featuredRank,
        starsDelta1d: dailyGain,
        starsDelta7d: fixture.starsDelta7d,
        starsDelta30d: starsDelta30d,
        saveCount: Math.max(1, Math.round(fixture.stars * 0.045)),
        views7d: 0,
        publishedAt,
        lastSyncedAt: new Date(now),
      })
      .returning({ id: repos.id });

    const repoId = insertedRepo!.id;
    repoIdByFullName.set((fixture.owner + "/" + fixture.name).toLowerCase(), repoId);

    const categoryRows = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, fixture.primaryCategory))
      .limit(1);
    const categoryId = categoryRows[0]?.id;
    if (categoryId != null) {
      await db.insert(repoCategories).values({ repoId, categoryId, isPrimary: true });
    }
    if (fixture.goalSlugs.length > 0) {
      const goalRows = await db
        .select({ id: goals.id })
        .from(goals)
        .where(inArray(goals.slug, fixture.goalSlugs));
      for (const goal of goalRows) {
        await db.insert(repoGoals).values({ repoId, goalId: goal.id });
      }
    }

    // The Postgres media driver stores bytes in the database, so fixtures skip
    // the large original and watermarked download renditions there.
    const lightMedia = mediaDriver() === "db";
    const videoId = randomUUID();
    const fileNames: Record<string, string> = {
      play720: "play_720.mp4",
      play480: "play_480.mp4",
      preview: "preview.mp4",
      download: "download.mp4",
    };
    const videoKeys: Record<string, string> = {};
    for (const rendition of canonical.renditions) {
      const fileName = fileNames[rendition.kind];
      if (!fileName) continue;
      if (lightMedia && rendition.kind === "download") continue;
      const key = "videos/" + videoId + "/" + fileName;
      await putObjectFromFile(key, rendition.filePath, rendition.contentType);
      videoKeys[fileName] = key;
    }
    const originalKey = lightMedia ? null : "videos/" + videoId + "/original.mp4";
    if (originalKey) await putObjectFromFile(originalKey, canonical.sourcePath, "video/mp4");
    const posterKeys = await renderPosters(videoId, fixture.title, fixture.owner + "/" + fixture.name, accent);

    await db.insert(videos).values({
      repoId,
      version: 1,
      status: "published",
      isCurrent: true,
      durationMs: canonical.durationMs,
      width: 720,
      height: 1280,
      sizeBytes: canonical.play720Size,
      posterTimeMs: 1000,
      originalKey,
      play720Key: videoKeys["play_720.mp4"],
      play480Key: videoKeys["play_480.mp4"],
      previewKey: videoKeys["preview.mp4"],
      posterKey: posterKeys.poster,
      posterSmKey: posterKeys.posterSm,
      downloadKey: videoKeys["download.mp4"],
      captionsKey: null,
      source: "pipeline",
      publishedAt,
    });

    const rand = mulberry32((i + 1) * 1000);
    const snapshotRows: { repoId: string; day: string; stars: number; forks: number }[] = [];
    const forkGain = Math.max(1, Math.round(fixture.forks / 400));
    for (let k = 0; k < 30; k += 1) {
      const day = new Date(now - k * 86400000);
      snapshotRows.push({
        repoId,
        day: toDayString(day),
        stars: Math.max(0, fixture.stars - dailyGain * k),
        forks: Math.max(0, fixture.forks - forkGain * k),
      });
    }
    await db.insert(starSnapshots).values(snapshotRows);

    let views7d = 0;
    const statsRows: {
      repoId: string;
      day: string;
      views: number;
      plays: number;
      completes: number;
      saves: number;
      shares: number;
      opens: number;
    }[] = [];
    for (let k = 0; k < 14; k += 1) {
      const day = new Date(now - k * 86400000);
      const views = Math.max(1, Math.round(fixture.stars * 0.006 * (0.6 + rand() * 0.6)));
      const plays = Math.round(views * 0.72);
      const completes = Math.round(plays * 0.55);
      const saves = Math.round(views * 0.08);
      const shares = Math.round(views * 0.03);
      const opens = Math.round(views * 0.12);
      if (k < 7) views7d += views;
      statsRows.push({ repoId, day: toDayString(day), views, plays, completes, saves, shares, opens });
    }
    await db.insert(repoStatsDaily).values(statsRows);
    await db.update(repos).set({ views7d, updatedAt: new Date() }).where(eq(repos.id, repoId));

    inserted += 1;
  }
  return inserted;
}

async function seedCollections(repoIdByFullName: Map<string, string>): Promise<void> {
  const existing = await db.select({ id: collections.id }).from(collections);
  if (existing.length > 0) {
    console.log("[seed] collections already present, skipping");
    return;
  }
  const definitions = [
    {
      slug: "free-ai-tools",
      title: "Free AI tools",
      description: "Open tools you can run without paying a cent.",
      match: (fixture: (typeof FIXTURE_REPOS)[number]) => fixture.cost === "free",
    },
    {
      slug: "run-on-your-laptop",
      title: "Run AI on your laptop",
      description: "Keep everything local, private and offline.",
      match: (fixture: (typeof FIXTURE_REPOS)[number]) => fixture.goalSlugs.includes("run-ai-on-my-laptop"),
    },
    {
      slug: "no-code-picks",
      title: "No-code picks",
      description: "No code required to get started.",
      match: (fixture: (typeof FIXTURE_REPOS)[number]) => fixture.difficulty === "no_code",
    },
  ];
  let sort = 0;
  for (const definition of definitions) {
    const members = FIXTURE_REPOS.filter(definition.match).slice(0, 8);
    const coverFullName = members[0] ? (members[0].owner + "/" + members[0].name).toLowerCase() : null;
    const coverRepoId = coverFullName ? (repoIdByFullName.get(coverFullName) ?? null) : null;
    const [collection] = await db
      .insert(collections)
      .values({
        slug: definition.slug,
        title: definition.title,
        description: definition.description,
        isPublished: true,
        sort,
        coverRepoId,
      })
      .returning({ id: collections.id });
    sort += 1;
    let position = 0;
    for (const member of members) {
      const memberId = repoIdByFullName.get((member.owner + "/" + member.name).toLowerCase());
      if (!memberId) continue;
      await db.insert(collectionItems).values({
        collectionId: collection!.id,
        repoId: memberId,
        position,
        blurb: member.tagline,
      });
      position += 1;
    }
  }
  console.log("[seed] collections seeded:", definitions.length);
}

async function main(): Promise<void> {
  const started = Date.now();
  await seedTaxonomy();
  await seedSettings();

  const existingRows = await db.select({ githubId: repos.githubId }).from(repos);
  const existing = new Set(existingRows.map((row) => row.githubId));
  const repoIdByFullName = new Map<string, string>();

  if (existing.size >= FIXTURE_REPOS.length) {
    console.log("[seed] fixtures already present; only recomputing trending.");
    const updated = await recomputeTrendingScores();
    console.log("[seed] done. trending recomputed:", updated);
    process.exit(0);
  }

  const workDir = join(process.cwd(), ".seed-media-tmp");
  await rm(workDir, { recursive: true, force: true });
  let canonical: CanonicalMedia;
  try {
    canonical = await generateCanonicalMedia(workDir);
    const inserted = await seedRepos(canonical, existing, repoIdByFullName);
    await seedCollections(repoIdByFullName);
    const updated = await recomputeTrendingScores();
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(
      "[seed] done. inserted repos:",
      inserted,
      "| trending recomputed:",
      updated,
      "| took",
      seconds + "s",
    );
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
  process.exit(0);
}

main().catch((error) => {
  console.error("[seed] failed", error);
  process.exit(1);
});
