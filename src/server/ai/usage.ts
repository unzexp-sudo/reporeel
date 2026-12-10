import { gte } from "drizzle-orm";
import { db } from "@/server/db";
import { aiUsage } from "@/server/db/schema";
import { env } from "@/lib/env";
import { computeCostUsd } from "@/server/ai/prices";
import { sendAlert } from "@/server/jobs/alerts";

/** Record a completed AI call and its computed cost (spec section 11). */
export async function recordAiUsage(input: {
  job: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  repoId?: string | null;
}): Promise<void> {
  const cost = computeCostUsd(input.model, input.inputTokens, input.outputTokens);
  await db.insert(aiUsage).values({
    job: input.job,
    model: input.model,
    inputTokens: input.inputTokens,
    outputTokens: input.outputTokens,
    costUsd: cost.toFixed(5),
    repoId: input.repoId ?? null,
  });
}

function startOfToday(): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

/** Today's spend in USD across all models. */
export async function todaySpendUsd(): Promise<number> {
  const rows = await db
    .select({ costUsd: aiUsage.costUsd })
    .from(aiUsage)
    .where(gte(aiUsage.ts, startOfToday()));
  let total = 0;
  for (const row of rows) total += Number(row.costUsd);
  return total;
}

/** True when the daily budget has been reached (spec 11: pause AI jobs). */
export async function aiBudgetExceeded(): Promise<boolean> {
  const budget = env().AI_DAILY_BUDGET_USD;
  if (budget <= 0) return false;
  const spent = await todaySpendUsd();
  return spent >= budget;
}

/** Alert once when the budget trips; cheap and idempotent enough to call often. */
export async function alertIfBudgetExceeded(): Promise<void> {
  if (await aiBudgetExceeded()) {
    const spent = await todaySpendUsd();
    await sendAlert("AI daily budget exceeded", {
      spentUsd: spent.toFixed(4),
      budgetUsd: String(env().AI_DAILY_BUDGET_USD),
    });
  }
}
