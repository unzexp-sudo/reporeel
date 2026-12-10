import { z } from "zod";
import { COST, DIFFICULTY, PLATFORMS, SITE_LIMITS } from "@/lib/constants";
import { cursorQuerySchema } from "@/lib/validators/common";

export const howToStepSchema = z.object({
  title: z.string().min(1).max(80),
  body: z.string().min(1).max(400),
});
export type HowToStep = z.infer<typeof howToStepSchema>;

export const howToStepsSchema = z.array(howToStepSchema).max(10);

export const repoCardCategorySchema = z.object({
  slug: z.string(),
  name: z.string(),
  color: z.string().nullable(),
});

/** Shape returned by every list endpoint (spec section 9). */
export type RepoCard = {
  id: string;
  owner: string;
  name: string;
  title: string;
  tagline: string;
  difficulty: "no_code" | "copy_paste" | "developer" | null;
  cost: "free" | "needs_api_key" | "paid_service";
  needsGpu: boolean;
  stars: number;
  saveCount: number;
  starsDelta7d: number;
  category: { slug: string; name: string; color: string | null } | null;
  posterUrl: string | null;
  posterSmUrl: string | null;
  previewUrl: string | null;
  play480Url: string | null;
  isSaved: boolean;
};

export const EXPLORE_TABS = ["trending", "new", "top", "try"] as const;
export const EXPLORE_SORTS = ["trending", "newest", "stars", "saves"] as const;
export const TOP_WINDOWS = ["7d", "30d", "all"] as const;
export const LICENSE_FILTERS = ["any", "permissive"] as const;

const multiEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.enum(values), z.array(z.enum(values))])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      const list = Array.isArray(value) ? value : [value];
      return list.length > 0 ? list : undefined;
    });

export const exploreFilterSchema = z.object({
  tab: z.enum(EXPLORE_TABS).default("trending"),
  sort: z.enum(EXPLORE_SORTS).optional(),
  window: z.enum(TOP_WINDOWS).default("all"),
  category: z.string().max(80).optional(),
  goal: z.string().max(80).optional(),
  difficulty: multiEnum(DIFFICULTY),
  cost: multiEnum(COST),
  platform: multiEnum(PLATFORMS),
  gpu: z.enum(["any", "no_gpu"]).default("any"),
  license: z.enum(LICENSE_FILTERS).default("any"),
  q: z.string().trim().max(120).optional(),
  collection: z.string().max(80).optional(),
});

export type ExploreFilters = z.infer<typeof exploreFilterSchema>;

export const reposQuerySchema = exploreFilterSchema.merge(cursorQuerySchema);

export const repoEditorialPatchSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  tagline: z.string().max(SITE_LIMITS.taglineMax).optional(),
  summary: z.string().max(1200).optional(),
  whoFor: z.array(z.string().min(1).max(60)).max(12).optional(),
  whatYouNeed: z.array(z.string().min(1).max(60)).max(12).optional(),
  difficulty: z.enum(DIFFICULTY).nullable().optional(),
  cost: z.enum(COST).optional(),
  needsGpu: z.boolean().optional(),
  platforms: z.array(z.enum(PLATFORMS)).max(7).optional(),
  demoUrl: z.string().url().max(500).nullable().optional(),
  howToSteps: howToStepsSchema.optional(),
  primaryCategoryId: z.number().int().positive().nullable().optional(),
  categoryIds: z.array(z.number().int().positive()).max(8).optional(),
  goalIds: z.array(z.number().int().positive()).max(16).optional(),
  alternativeRepoIds: z.array(z.string().uuid()).max(8).optional(),
  featured: z.boolean().optional(),
  featuredRank: z.number().int().min(0).max(9999).nullable().optional(),
});

export type RepoEditorialPatch = z.infer<typeof repoEditorialPatchSchema>;

export const repoDecisionSchema = z.object({
  action: z.enum(["approve", "reject", "snooze", "hide", "publish", "delist", "resync", "regenerate-ai", "mark-duplicate"]),
  reason: z.string().max(280).optional(),
  snoozeDays: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional(),
  duplicateOfRepoId: z.string().uuid().optional(),
});
export type RepoDecision = z.infer<typeof repoDecisionSchema>;
