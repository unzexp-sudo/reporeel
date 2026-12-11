import { z } from "zod";

/**
 * The script contract for the content pipeline.
 *
 * Deliberately narrow: a 30–40 second vertical video, one hook, three beat
 * variants and a caption. Anything the model returns outside this shape is
 * rejected rather than coerced, so a bad generation fails loudly in the
 * pipeline instead of silently shipping.
 */
export const PIPELINE_DURATION_MIN = 30;
export const PIPELINE_DURATION_MAX = 40;

export const pipelineScriptSchema = z.object({
  hook: z.string().min(3).max(120),
  hookVariants: z.array(z.string().min(3).max(120)).min(1).max(3),
  voiceover: z.string().min(20).max(2000),
  beats: z
    .array(
      z.object({
        atSeconds: z.number().min(0).max(PIPELINE_DURATION_MAX),
        text: z.string().min(1).max(400),
        onScreen: z.string().max(120).nullable(),
      }),
    )
    .min(3)
    .max(12),
  durationSeconds: z.number().min(PIPELINE_DURATION_MIN).max(PIPELINE_DURATION_MAX),
  caption: z.string().min(10).max(600),
  hashtags: z.array(z.string()).max(5),
  facts: z.array(z.string()).max(6),
});

export type PipelineScript = z.infer<typeof pipelineScriptSchema>;
