import { z } from "zod";
import {
  assertHappyWanSpendPolicy,
  estimateHappyWanCostUsd,
  readHappyWanSpendPolicy,
  type HappyWanModel,
  type HappyWanRegion,
  type HappyWanResolution,
  type HappyWanSpendPolicy,
} from "@/config/video-ai";

/**
 * Template + shot-library planner.
 *
 * The efficient path: a fixed 30s template (marketing/video/templates) whose
 * background slots are filled from a small library of HappyWan plates that were
 * generated once. Choosing a plate is deterministic and rotates by usage, so:
 *   - a repo review costs $0 in AI once the library exists;
 *   - two consecutive videos rarely reuse the same background;
 *   - only a flagged repo spends money (one optional 5s hero shot).
 */

export const SHOT_ROLES = ["hook", "beat", "proof", "transition", "cta"] as const;
export type ShotRole = (typeof SHOT_ROLES)[number];

/** Roles that can be filled from the generated plate library. */
export const PLATE_ROLES = ["hook", "beat", "transition", "cta"] as const;

export const templateSegmentSchema = z.object({
  id: z.string().min(1),
  role: z.enum(SHOT_ROLES),
  layer: z.enum(["plate", "screenshot", "remotion", "blender"]),
  startSeconds: z.number().min(0),
  endSeconds: z.number().positive(),
  scriptSlot: z.string().nullable().optional(),
  description: z.string().optional(),
});

export const videoTemplateSchema = z.object({
  id: z.string().min(1),
  version: z.number().int().positive(),
  durationSeconds: z.number().positive(),
  fps: z.number().int().positive().default(30),
  width: z.number().int().positive().default(1080),
  height: z.number().int().positive().default(1920),
  notes: z.string().optional(),
  segments: z.array(templateSegmentSchema).min(1),
  heroSlot: z
    .object({
      segmentId: z.string().min(1),
      durationSeconds: z.number().min(2).max(45).default(5),
      description: z.string().optional(),
    })
    .optional(),
});
export type VideoTemplate = z.infer<typeof videoTemplateSchema>;

export const libraryPlateSchema = z.object({
  id: z.string().min(1),
  role: z.enum(PLATE_ROLES),
  durationSeconds: z.number().positive().default(5),
  /** Raw HappyWan clip, relative to the Remotion public dir. */
  file: z.string().optional(),
  /** Seamless forward+reverse loop extended to the template length. */
  loopFile: z.string().optional(),
  prompt: z.string().optional(),
  costUsd: z.number().nonnegative().optional(),
});
export type LibraryPlate = z.infer<typeof libraryPlateSchema>;

export const libraryManifestSchema = z.object({
  version: z.number().optional(),
  plates: z.array(libraryPlateSchema),
});
export type LibraryManifest = z.infer<typeof libraryManifestSchema>;

export const repoSignalSchema = z.object({
  owner: z.string().min(1),
  name: z.string().min(1),
  stars: z.number().int().nonnegative().default(0),
  starsDelta7d: z.number().int().default(0),
  featured: z.boolean().default(false),
  /** Stable seed override for tests or for reproducing a past video. */
  seed: z.string().optional(),
});
export type RepoSignal = z.infer<typeof repoSignalSchema>;
/** Callers may omit defaults (stars/featured); planRender fills them in. */
export type RepoSignalInput = z.input<typeof repoSignalSchema>;

export type HeroThresholds = {
  minStarsDelta7d: number;
  minStars: number;
};

export const DEFAULT_HERO_THRESHOLDS: HeroThresholds = {
  minStarsDelta7d: 500,
  minStars: 50_000,
};

export type PlannerInput = {
  template: VideoTemplate;
  library: LibraryManifest;
  repo: RepoSignalInput;
  /** Hard per-video ceiling, default $1.50. */
  budgetUsd?: number;
  /** Hero shots are off unless the caller opts in. */
  allowHero?: boolean;
  heroThresholds?: HeroThresholds;
  policy?: HappyWanSpendPolicy;
  region?: HappyWanRegion;
  /** Plate usage counts from previous videos, keyed by plate id. */
  usage?: Record<string, number>;
  /** Per-video share of the one-off library cost, for reporting only. */
  libraryAmortizedUsd?: number;
};

export type PlacedSegment = z.infer<typeof templateSegmentSchema> & {
  plateId: string | null;
  plateFile: string | null;
};

export type RenderPlan = {
  repoSlug: string;
  templateId: string;
  durationSeconds: number;
  fps: number;
  segments: PlacedSegment[];
  hero: {
    enabled: boolean;
    segmentId: string | null;
    durationSeconds: number;
    model: HappyWanModel;
    resolution: HappyWanResolution;
    costUsd: number;
    reason: string;
  };
  cost: {
    heroUsd: number;
    libraryUsd: number;
    totalUsd: number;
    budgetUsd: number;
    withinBudget: boolean;
  };
  /** Incremented usage counts to persist after a successful render. */
  usageNext: Record<string, number>;
  warnings: string[];
};

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Pick the least-used plate for the role, stable for a given repo. */
function pickPlate(
  candidates: LibraryPlate[],
  usage: Record<string, number>,
  usedInThisVideo: Set<string>,
  seed: string,
): LibraryPlate | null {
  if (candidates.length === 0) return null;
  const fresh = candidates.filter((plate) => !usedInThisVideo.has(plate.id));
  const pool = fresh.length > 0 ? fresh : candidates;
  const minUsage = Math.min(...pool.map((plate) => usage[plate.id] ?? 0));
  const leastUsed = pool.filter((plate) => (usage[plate.id] ?? 0) === minUsage);
  return leastUsed[stableHash(seed) % leastUsed.length] ?? null;
}

function roleCandidates(library: LibraryManifest, role: string): LibraryPlate[] {
  const direct = library.plates.filter((plate) => plate.role === role);
  if (direct.length > 0) return direct;
  // No plate for this role yet: fall back to the neutral beat plates so a
  // template change never breaks a render.
  return library.plates.filter((plate) => plate.role === "beat");
}

function qualifiesForHero(repo: RepoSignal, thresholds: HeroThresholds): { eligible: boolean; reason: string } {
  if (repo.featured) return { eligible: true, reason: "flagged as a featured launch" };
  if (repo.starsDelta7d >= thresholds.minStarsDelta7d) {
    return { eligible: true, reason: `stars +7d ${repo.starsDelta7d} >= ${thresholds.minStarsDelta7d}` };
  }
  if (repo.stars >= thresholds.minStars) {
    return { eligible: true, reason: `stars ${repo.stars} >= ${thresholds.minStars}` };
  }
  return { eligible: false, reason: "not a launch-tier repo (no featured flag, below star thresholds)" };
}

export function planRender(input: PlannerInput): RenderPlan {
  const template = videoTemplateSchema.parse(input.template);
  const library = libraryManifestSchema.parse(input.library);
  const repo = repoSignalSchema.parse(input.repo);
  const policy = input.policy ?? readHappyWanSpendPolicy();
  const region = input.region ?? "ap-southeast-1";
  const budgetUsd = input.budgetUsd ?? 1.5;
  const thresholds = input.heroThresholds ?? DEFAULT_HERO_THRESHOLDS;
  const warnings: string[] = [];
  const usage = { ...(input.usage ?? {}) };
  const usageNext = { ...usage };
  const repoSlug = `${repo.owner.toLowerCase()}/${repo.name.toLowerCase()}`;
  const seedBase = repo.seed ?? repoSlug;

  // Template sanity: segments must tile the duration without gaps.
  const ordered = [...template.segments].sort((a, b) => a.startSeconds - b.startSeconds);
  let expectedStart = 0;
  for (const segment of ordered) {
    if (Math.abs(segment.startSeconds - expectedStart) > 0.001) {
      warnings.push(`template gap: "${segment.id}" starts at ${segment.startSeconds}s but ${expectedStart}s was expected`);
    }
    expectedStart = segment.endSeconds;
  }
  if (Math.abs(expectedStart - template.durationSeconds) > 0.001) {
    warnings.push(`template does not end at ${template.durationSeconds}s (ends at ${expectedStart}s)`);
  }

  const usedInThisVideo = new Set<string>();
  const segments: PlacedSegment[] = ordered.map((segment) => {
    if (segment.layer !== "plate") {
      return { ...segment, plateId: null, plateFile: null };
    }
    const candidates = roleCandidates(library, segment.role);
    if (candidates.length === 0) {
      warnings.push(`no plate library entries yet; "${segment.id}" falls back to the Remotion gradient`);
      return { ...segment, plateId: null, plateFile: null };
    }
    const plate = pickPlate(candidates, usage, usedInThisVideo, `${seedBase}:${segment.id}`);
    if (!plate) return { ...segment, plateId: null, plateFile: null };
    usedInThisVideo.add(plate.id);
    usageNext[plate.id] = (usageNext[plate.id] ?? 0) + 1;
    if (!library.plates.some((entry) => entry.role === segment.role)) {
      warnings.push(`no "${segment.role}" plate in the library; used ${plate.id} instead`);
    }
    if (!plate.loopFile && !plate.file) {
      warnings.push(`plate "${plate.id}" has no file yet (generate the library first)`);
    }
    return { ...segment, plateId: plate.id, plateFile: plate.loopFile ?? plate.file ?? null };
  });

  const heroSlot = template.heroSlot;
  const heroSegmentId = heroSlot?.segmentId ?? null;
  const heroDurationSeconds = heroSlot?.durationSeconds ?? 5;
  const heroModel = policy.model;
  const heroResolution = policy.resolution;
  let heroEnabled = false;
  let heroReason = "hero shots are disabled for this run";
  let heroCostUsd = 0;

  const eligibility = qualifiesForHero(repo, thresholds);
  if (!input.allowHero) {
    heroReason = "hero shots are disabled for this run (library-only recipe)";
  } else if (!heroSlot) {
    heroReason = "template has no hero slot";
  } else if (!eligibility.eligible) {
    heroReason = eligibility.reason;
  } else {
    try {
      assertHappyWanSpendPolicy({ model: heroModel, resolution: heroResolution, durationSeconds: heroDurationSeconds }, policy);
      const cost = estimateHappyWanCostUsd({
        region,
        model: heroModel,
        resolution: heroResolution,
        outputSeconds: heroDurationSeconds,
      });
      const libraryAmortized = input.libraryAmortizedUsd ?? 0;
      if (cost + libraryAmortized > budgetUsd) {
        heroReason = `would cost ${cost.toFixed(2)} which exceeds the ${budgetUsd.toFixed(2)} budget`;
      } else {
        heroEnabled = true;
        heroCostUsd = cost;
        heroReason = eligibility.reason;
      }
    } catch (error) {
      heroReason = (error as Error).message;
    }
  }

  // A hero shot replaces the hook plate, so refund that plate's usage count.
  if (heroEnabled && heroSegmentId) {
    const hook = segments.find((segment) => segment.id === heroSegmentId);
    if (hook?.plateId) {
      // The hero replaces the hook plate: undo the usage increment we just
      // added so rotation is not skewed by plates that were never rendered.
      const previous = usage[hook.plateId] ?? 0;
      if (previous === 0) delete usageNext[hook.plateId];
      else usageNext[hook.plateId] = previous;
      hook.plateId = null;
      hook.plateFile = null;
    }
  }

  const libraryUsd = input.libraryAmortizedUsd ?? 0;
  const totalUsd = Math.round((heroCostUsd + libraryUsd) * 10_000) / 10_000;
  const withinBudget = totalUsd <= budgetUsd;

  return {
    repoSlug,
    templateId: template.id,
    durationSeconds: template.durationSeconds,
    fps: template.fps,
    segments,
    hero: {
      enabled: heroEnabled,
      segmentId: heroEnabled ? heroSegmentId : null,
      durationSeconds: heroDurationSeconds,
      model: heroModel,
      resolution: heroResolution,
      costUsd: heroCostUsd,
      reason: heroReason,
    },
    cost: { heroUsd: heroCostUsd, libraryUsd, totalUsd, budgetUsd, withinBudget },
    usageNext,
    warnings,
  };
}

/** Flatten a plan into the props a Remotion composition can consume. */
export function planToCompositionProps(plan: RenderPlan): {
  templateId: string;
  repoSlug: string;
  segments: { id: string; role: ShotRole; fromFrame: number; toFrame: number; plateFile: string | null }[];
  hero: { enabled: boolean; fromFrame: number; toFrame: number };
} {
  const fps = plan.fps;
  return {
    templateId: plan.templateId,
    repoSlug: plan.repoSlug,
    segments: plan.segments.map((segment) => ({
      id: segment.id,
      role: segment.role,
      fromFrame: Math.round(segment.startSeconds * fps),
      toFrame: Math.round(segment.endSeconds * fps),
      plateFile: segment.plateFile,
    })),
    hero: {
      enabled: plan.hero.enabled,
      fromFrame: Math.round((plan.segments.find((segment) => segment.id === plan.hero.segmentId)?.startSeconds ?? 0) * fps),
      toFrame: Math.round((plan.segments.find((segment) => segment.id === plan.hero.segmentId)?.endSeconds ?? 0) * fps),
    },
  };
}
