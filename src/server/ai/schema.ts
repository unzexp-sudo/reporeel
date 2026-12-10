import { z } from "zod";
import { COST, DIFFICULTY, PLATFORMS } from "@/lib/constants";

/**
 * The JSON contract for the fast-model classification call (spec section 11).
 * Output is validated with Zod; on invalid output we retry once with the
 * validation error appended, then leave the candidate unscored.
 */
export const howToStepSchema = z.object({
  title: z.string().min(1).max(80),
  body: z.string().min(1).max(400),
});

export const riskFlags = ["nsfw", "malware_suspect", "abandoned", "unclear_license", "misleading_claims"] as const;

export const aiClassificationSchema = z.object({
  is_ai_related: z.boolean(),
  is_end_user_tool: z.boolean(),
  consumer_appeal: z.number().int().min(0).max(10),
  visual_demo_potential: z.number().int().min(0).max(10),
  difficulty: z.enum(DIFFICULTY),
  cost: z.enum(COST),
  needs_gpu: z.boolean(),
  platforms: z.array(z.enum(PLATFORMS)).max(7),
  primary_category_slug: z.string().min(1).max(80),
  goal_slugs: z.array(z.string().min(1).max(80)).max(16),
  title: z.string().min(1).max(120),
  tagline: z.string().min(1).max(90),
  summary: z.string().min(1).max(1200),
  who_for: z.array(z.string().min(1).max(60)).max(12),
  what_you_need: z.array(z.string().min(1).max(60)).max(12),
  how_to_steps: z.array(howToStepSchema).length(3),
  risk_flags: z.array(z.enum(riskFlags)).max(5),
  reasoning: z.string().min(1).max(600),
});

export type AiClassification = z.infer<typeof aiClassificationSchema>;
