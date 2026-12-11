import OpenAI from "openai";
import { env } from "@/lib/env";
import { pipelineScriptSchema, type PipelineScript } from "@/lib/validators/pipeline";
import { recordAiUsage, aiBudgetExceeded } from "@/server/ai/usage";
import { buildScriptPrompt, type ScriptPromptInput } from "@/server/ai/prompts/script";

/**
 * Script generation for the content pipeline.
 *
 * One model call, one schema. If the model returns something that does not fit
 * the contract, the caller marks the pipeline item failed with the parse error
 * instead of shipping a half-formed script.
 */

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!client) client = new OpenAI({ apiKey: env().DEEPSEEK_API_KEY, baseURL: env().DEEPSEEK_BASE_URL });
  return client;
}

function stripFences(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
}

export async function generateScript(
  input: ScriptPromptInput & { repoId: string },
): Promise<PipelineScript> {
  if (await aiBudgetExceeded()) {
    throw new Error("Daily AI budget reached. Increase AI_DAILY_BUDGET_USD or try tomorrow.");
  }

  const model = env().DEEPSEEK_MODEL_WRITER;
  const completion = await getClient().chat.completions.create({
    model,
    messages: [{ role: "user", content: buildScriptPrompt(input) }],
    response_format: { type: "json_object" },
    temperature: 0.4,
  });

  await recordAiUsage({
    job: "pipeline.script",
    model,
    inputTokens: completion.usage?.prompt_tokens ?? 0,
    outputTokens: completion.usage?.completion_tokens ?? 0,
    repoId: input.repoId,
  });

  const raw = stripFences(completion.choices[0]?.message?.content ?? "");
  if (!raw) throw new Error("The model returned an empty script.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("The model returned invalid JSON.");
  }

  const result = pipelineScriptSchema.safeParse(parsed);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new Error(`Script failed validation: ${first?.path.join(".") ?? "unknown"} — ${first?.message ?? "invalid"}`);
  }
  return result.data;
}
