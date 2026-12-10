/**
 * AI classification score (spec section 11). The formula and constants live in
 * exactly one file so it is unit-testable:
 *
 *   ai_score = 10 x (0.30 x consumer_appeal/10
 *                  + 0.25 x visual_demo_potential/10
 *                  + 0.20 x popularity
 *                  + 0.15 x momentum
 *                  + 0.10 x usability)
 */
export const AI_SCORE_WEIGHTS = {
  consumerAppeal: 0.3,
  visualDemo: 0.25,
  popularity: 0.2,
  momentum: 0.15,
  usability: 0.1,
} as const;

/** popularity = min(1, log10(stars) / 5) */
export function popularityScore(stars: number): number {
  const value = Math.max(1, stars);
  return Math.min(1, Math.log10(value) / 5);
}

/** momentum = min(1, log10(1 + stars_delta_30d) / 4) */
export function momentumScore(starsDelta30d: number): number {
  return Math.min(1, Math.log10(1 + Math.max(0, starsDelta30d)) / 4);
}

export type UsabilityInput = {
  isEndUserTool: boolean;
  hasInstaller: boolean;
  hasDocker: boolean;
  hasDemo: boolean;
};

/** usability = 1 if end-user tool with installer/docker/demo, 0.5 if tool only. */
export function usabilityScore(input: UsabilityInput): number {
  if (!input.isEndUserTool) return 0;
  return input.hasInstaller || input.hasDocker || input.hasDemo ? 1 : 0.5;
}

export type AiScoreInput = {
  consumerAppeal: number;
  visualDemoPotential: number;
  popularity: number;
  momentum: number;
  usability: number;
};

export function computeAiScore(input: AiScoreInput): number {
  const raw =
    AI_SCORE_WEIGHTS.consumerAppeal * (input.consumerAppeal / 10) +
    AI_SCORE_WEIGHTS.visualDemo * (input.visualDemoPotential / 10) +
    AI_SCORE_WEIGHTS.popularity * input.popularity +
    AI_SCORE_WEIGHTS.momentum * input.momentum +
    AI_SCORE_WEIGHTS.usability * input.usability;
  return Math.round(raw * 10 * 100) / 100;
}
