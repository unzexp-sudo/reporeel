/**
 * AI price table (spec section 11). Per-model USD per 1M tokens. The budget
 * guard in usage.ts compares today's computed spend against AI_DAILY_BUDGET_USD.
 */
export type ModelPrice = { input: number; output: number };

export const AI_PRICES: Record<string, ModelPrice> = {
  "deepseek-chat": { input: 0.27, output: 1.1 },
  "deepseek-reasoner": { input: 0.55, output: 2.19 },
};

export const DEFAULT_MODEL_PRICE: ModelPrice = { input: 0.27, output: 1.1 };

export function priceFor(model: string): ModelPrice {
  return AI_PRICES[model] ?? DEFAULT_MODEL_PRICE;
}

export function computeCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = priceFor(model);
  return (inputTokens / 1_000_000) * price.input + (outputTokens / 1_000_000) * price.output;
}
