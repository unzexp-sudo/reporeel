import { z } from "zod";
import { ADMIN_ROLES } from "@/lib/constants";
import { cursorQuerySchema, uuidSchema } from "@/lib/validators/common";

/** Zod schemas for every admin API input (spec section 9: validate all inputs). */

export const mfaEnrollConfirmSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
});

export const mfaVerifySchema = z.object({
  code: z.string().min(6).max(20),
  recovery: z.boolean().optional(),
});

export const mfaStepUpSchema = z.object({
  code: z.string().min(6).max(20),
});

export const adminListQuerySchema = cursorQuerySchema.extend({
  q: z.string().max(120).optional(),
  status: z.string().max(40).optional(),
  sort: z.string().max(40).optional(),
  dir: z.enum(["asc", "desc"]).optional(),
});

export const queueQuerySchema = adminListQuerySchema.extend({
  sort: z.enum(["score", "stars"]).optional(),
  category: z.string().max(80).optional(),
  flags: z.string().max(40).optional(),
  minScore: z.coerce.number().min(0).max(10).optional(),
  maxScore: z.coerce.number().min(0).max(10).optional(),
});

export const repoDecisionInputSchema = z.object({
  action: z.enum([
    "approve",
    "reject",
    "snooze",
    "hide",
    "publish",
    "delist",
    "resync",
    "regenerate-ai",
    "mark-duplicate",
  ]),
  reason: z.string().max(280).optional(),
  snoozeDays: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional(),
  duplicateOfRepoId: uuidSchema.optional(),
});

export const bulkDecisionSchema = z.object({
  ids: z.array(uuidSchema).min(1).max(500),
  action: z.enum(["approve", "reject", "snooze"]),
  reason: z.string().max(280).optional(),
  snoozeDays: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional(),
});

export const addReposSchema = z.object({
  urls: z.array(z.string().min(1).max(300)).min(1).max(50),
});

export const videoPosterSchema = z.object({
  posterTimeMs: z.number().int().min(0).max(60_000),
});

export const videoPublishSchema = z.object({
  publishAt: z.string().nullable().optional(),
});

export const videoRollbackSchema = z.object({
  version: z.number().int().positive(),
});

export const collectionCreateSchema = z.object({
  title: z.string().min(1).max(80),
  slug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and hyphens only.")
    .optional(),
  description: z.string().max(280).optional(),
  coverRepoId: uuidSchema.nullable().optional(),
});

export const collectionPatchSchema = collectionCreateSchema.partial().extend({
  isPublished: z.boolean().optional(),
  sort: z.number().int().optional(),
});

export const collectionItemsSchema = z.object({
  items: z
    .array(
      z.object({
        repoId: uuidSchema,
        position: z.number().int().min(0),
        blurb: z.string().max(280).nullable().optional(),
      }),
    )
    .max(200),
});

export const homepageSettingsSchema = z.object({
  heroHeadline: z.string().max(140).optional(),
  heroSubline: z.string().max(280).optional(),
  sections: z
    .array(
      z.object({
        key: z.enum([
          "trending",
          "top_rated",
          "goals",
          "staff_picks",
          "new",
          "collections",
          "categories",
        ]),
        visible: z.boolean(),
      }),
    )
    .optional(),
  staffPicks: z
    .array(z.object({ repoId: uuidSchema, featuredRank: z.number().int().min(0).max(9999) }))
    .optional(),
});

export const requestDecisionSchema = z.object({
  reason: z.string().max(280).optional(),
  targetRequestId: uuidSchema.optional(),
});

export const reportActionSchema = z.object({
  note: z.string().min(1).max(1000),
  action: z.enum(["hide_repo", "delete_list", "suspend_profile"]).optional(),
});

export const reportDismissSchema = z.object({
  note: z.string().min(1).max(1000),
});

export const userModerationSchema = z.object({
  reason: z.string().max(280).optional(),
});

export const inviteSchema = z.object({
  email: z.string().email().max(254),
  role: z.enum(ADMIN_ROLES),
});

export const changeRoleSchema = z.object({
  role: z.enum(ADMIN_ROLES),
});

export const taxonomySchema = z.object({
  categories: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        slug: z.string().min(1).max(80),
        name: z.string().min(1).max(80),
        description: z.string().max(280).optional(),
        icon: z.string().max(40).optional(),
        color: z.string().max(20).optional(),
        sort: z.number().int(),
        isActive: z.boolean(),
      }),
    )
    .max(200),
  goals: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        slug: z.string().min(1).max(80),
        name: z.string().min(1).max(80),
        emoji: z.string().max(8).optional(),
        description: z.string().max(280).optional(),
        sort: z.number().int(),
        isActive: z.boolean(),
      }),
    )
    .max(200),
});

export const ingestSettingsSchema = z.object({
  topics: z.array(z.string().min(1).max(60)).max(200).optional(),
  min_stars_search: z.number().int().min(0).optional(),
  min_stars_manual: z.number().int().min(0).optional(),
  pushed_within_days: z.number().int().min(1).max(3650).optional(),
  pages_per_topic: z.number().int().min(1).max(50).optional(),
  max_new_candidates_per_run: z.number().int().min(1).optional(),
  auto_reject_below_score: z.number().min(0).max(10).optional(),
  curatedSources: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        url: z.string().url().max(500),
        isEnabled: z.boolean(),
      }),
    )
    .max(200)
    .optional(),
});

export const flagsSchema = z.object({
  feed_enabled: z.boolean().optional(),
  try_tab_enabled: z.boolean().optional(),
  requests_enabled: z.boolean().optional(),
  downloads_enabled: z.boolean().optional(),
  signups_enabled: z.boolean().optional(),
});

export const brandOverridesSchema = z.object({
  tagline: z.string().max(140).optional(),
  aboutCopy: z.string().max(2000).optional(),
});

export const alertsSchema = z.object({
  webhookUrl: z.union([z.string().url().max(500), z.literal("")]),
});

export const auditQuerySchema = adminListQuerySchema.extend({
  actor: z.string().max(120).optional(),
  action: z.string().max(120).optional(),
  targetType: z.string().max(40).optional(),
  targetId: z.string().max(80).optional(),
  from: z.string().max(40).optional(),
  to: z.string().max(40).optional(),
});
