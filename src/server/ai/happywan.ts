import { createWriteStream } from "node:fs";
import { mkdir, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { Readable } from "node:stream";
import { pipeline as streamPipeline } from "node:stream/promises";
import { z } from "zod";
import {
  estimateHappyWanCostUsd,
  formatUsd,
  readHappyWanConfig,
  type HappyWanConfig,
  type HappyWanMediaType,
  type HappyWanModel,
  type HappyWanRatio,
  type HappyWanReferenceTaskType,
  type HappyWanRegion,
  type HappyWanResolution,
} from "@/config/video-ai";

/**
 * HappyWan video generation client (Alibaba Cloud Model Studio).
 *
 * Async contract: create a task, then poll it. The API only accepts async
 * calls (X-DashScope-Async: enable); the output video URL is valid for 24h, so
 * always download promptly. Docs:
 * https://www.alibabacloud.com/help/en/model-studio/happywan
 */

export type HappyWanMedia = { type: HappyWanMediaType; url: string };

export type HappyWanCreateInput = {
  prompt?: string;
  /** 2-45 seconds, or -1 to let the model choose (never use -1 in batch jobs). */
  duration: number;
  /** Defaults to HAPPYWAN_MODEL (happywan-prime: much faster dispatch). */
  model?: HappyWanModel;
  /** Defaults to HAPPYWAN_RESOLUTION (720P). Never rely on the API default (1080P). */
  resolution?: HappyWanResolution;
  /** Defaults to the vertical channel ratio. */
  ratio?: HappyWanRatio;
  /** Defaults to false: the channel adds its own ElevenLabs voiceover. */
  audio?: boolean;
  media?: HappyWanMedia[];
  referenceTaskType?: HappyWanReferenceTaskType;
  outputFormat?: "mp4" | "mov";
  watermark?: boolean;
  returnLastFrame?: boolean;
  region?: HappyWanRegion;
  modelOverrideForPricing?: HappyWanModel;
};

export type HappyWanTaskStatus = "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELED" | "UNKNOWN";

export type HappyWanUsage = {
  videoCount: number;
  durationSeconds: number;
  inputVideoSeconds: number;
  outputVideoSeconds: number;
  fps: number;
  resolutionPx: number;
  ratio: string;
};

export type HappyWanTask = {
  taskId: string;
  status: HappyWanTaskStatus;
  videoUrl: string | null;
  lastFrameUrl: string | null;
  usage: HappyWanUsage | null;
  code: string | null;
  message: string | null;
};

export class HappyWanError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryable: boolean;
  constructor(message: string, options: { code?: string; status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = "HappyWanError";
    this.code = options.code ?? "happywan_error";
    this.status = options.status ?? 0;
    this.retryable = options.retryable ?? false;
  }
}

const createResponseSchema = z.object({
  output: z.object({
    task_id: z.string().min(1),
    task_status: z.string().optional(),
  }),
  request_id: z.string().optional(),
});

const usageSchema = z.object({
  video_count: z.number().int().optional(),
  duration: z.number().optional(),
  input_video_duration: z.number().optional(),
  output_video_duration: z.number().optional(),
  fps: z.number().optional(),
  SR: z.number().optional(),
  ratio: z.string().optional(),
});

const taskResponseSchema = z.object({
  output: z.object({
    task_id: z.string().min(1),
    task_status: z.string(),
    video_url: z.string().url().optional(),
    last_frame_url: z.string().url().optional(),
    code: z.string().optional(),
    message: z.string().optional(),
    usage: usageSchema.optional(),
  }),
  request_id: z.string().optional(),
});

type FetchLike = typeof fetch;

export type HappyWanClientOptions = {
  config?: HappyWanConfig;
  fetchImpl?: FetchLike;
  /** Retry attempts for 429/5xx and network failures. */
  maxRetries?: number;
  /** Base delay for exponential backoff in ms. */
  retryDelayMs?: number;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500 || status === 408;
}

/** Build the request body once so it can be tested and printed by dry runs. */
export function buildCreateTaskBody(input: HappyWanCreateInput, config: HappyWanConfig): Record<string, unknown> {
  const model = input.model ?? config.defaultModel;
  const resolution = input.resolution ?? config.defaultResolution;
  if (!Number.isFinite(input.duration) || (input.duration !== -1 && (input.duration < 2 || input.duration > 45))) {
    throw new HappyWanError(`duration must be 2-45 seconds or -1, received ${input.duration}`, {
      code: "invalid_duration",
    });
  }
  if (!input.prompt && !(input.media && input.media.length > 0)) {
    throw new HappyWanError("HappyWan needs a prompt or at least one media input.", { code: "missing_input" });
  }
  if (input.referenceTaskType === "edit" || input.referenceTaskType === "extend") {
    if (!input.media?.some((item) => item.type === "reference_video")) {
      throw new HappyWanError(`${input.referenceTaskType} mode requires a reference_video input.`, {
        code: "missing_reference_video",
      });
    }
  }

  const media = input.media?.map((item) => ({ type: item.type, url: item.url }));
  const parameters: Record<string, unknown> = {
    resolution,
    ratio: input.ratio ?? "9:16",
    duration: input.duration,
    // Native audio is billed the same but the channel uses ElevenLabs VO.
    audio: input.audio ?? false,
    output_format: input.outputFormat ?? "mp4",
    watermark: input.watermark ?? false,
  };
  if (input.referenceTaskType) parameters.reference_task_type = input.referenceTaskType;
  if (input.returnLastFrame) parameters.return_last_frame = true;

  return {
    model,
    input: {
      ...(input.prompt ? { prompt: input.prompt } : {}),
      ...(media && media.length > 0 ? { media } : {}),
    },
    parameters,
  };
}

export class HappyWanClient {
  private readonly config: HappyWanConfig;
  private readonly fetchImpl: FetchLike;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;

  constructor(options: HappyWanClientOptions = {}) {
    this.config = options.config ?? readHappyWanConfig();
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.maxRetries = options.maxRetries ?? 4;
    this.retryDelayMs = options.retryDelayMs ?? 2_000;
  }

  get pricingContext() {
    return { region: this.config.region };
  }

  /** Submit a task. Returns the task id; poll it with getTask/waitForTask. */
  async createTask(input: HappyWanCreateInput): Promise<{ taskId: string }> {
    const body = buildCreateTaskBody(input, this.config);
    const response = await this.request("/api/v1/services/aigc/video-generation/video-synthesis", {
      method: "POST",
      headers: { "X-DashScope-Async": "enable" },
      body: JSON.stringify(body),
    });
    const parsed = createResponseSchema.safeParse(response.json);
    if (!parsed.success) {
      throw new HappyWanError("HappyWan returned an unexpected create-task response.", {
        code: "invalid_response",
        status: response.status,
      });
    }
    return { taskId: parsed.data.output.task_id };
  }

  async getTask(taskId: string): Promise<HappyWanTask> {
    const response = await this.request(`/api/v1/tasks/${encodeURIComponent(taskId)}`, { method: "GET" });
    const parsed = taskResponseSchema.safeParse(response.json);
    if (!parsed.success) {
      throw new HappyWanError("HappyWan returned an unexpected task response.", {
        code: "invalid_response",
        status: response.status,
      });
    }
    const output = parsed.data.output;
    return {
      taskId: output.task_id,
      status: (output.task_status as HappyWanTaskStatus) ?? "UNKNOWN",
      videoUrl: output.video_url ?? null,
      lastFrameUrl: output.last_frame_url ?? null,
      usage: output.usage
        ? {
            videoCount: output.usage.video_count ?? 1,
            durationSeconds: output.usage.duration ?? 0,
            inputVideoSeconds: output.usage.input_video_duration ?? 0,
            outputVideoSeconds: output.usage.output_video_duration ?? output.usage.duration ?? 0,
            fps: output.usage.fps ?? 24,
            resolutionPx: output.usage.SR ?? 0,
            ratio: output.usage.ratio ?? "unknown",
          }
        : null,
      code: output.code ?? null,
      message: output.message ?? null,
    };
  }

  /**
   * Poll until the task settles. PENDING/RUNNING are retried; FAILED and
   * CANCELED throw. Times out with the last observed status in the message.
   */
  async waitForTask(
    taskId: string,
    options: { pollMs?: number; timeoutMs?: number } = {},
  ): Promise<HappyWanTask> {
    const pollMs = options.pollMs ?? 5_000;
    const timeoutMs = options.timeoutMs ?? 15 * 60_000;
    const deadline = Date.now() + timeoutMs;
    let last: HappyWanTask | null = null;

    while (Date.now() < deadline) {
      last = await this.getTask(taskId);
      if (last.status === "SUCCEEDED") return last;
      if (last.status === "FAILED" || last.status === "CANCELED" || last.status === "UNKNOWN") {
        throw new HappyWanError(
          `HappyWan task ${taskId} ${last.status}${last.message ? `: ${last.message}` : ""}`,
          { code: last.code ?? "task_failed" },
        );
      }
      await sleep(pollMs);
    }
    throw new HappyWanError(
      `HappyWan task ${taskId} did not finish within ${Math.round(timeoutMs / 1000)}s (last status: ${last?.status ?? "unknown"}).`,
      { code: "task_timeout", retryable: true },
    );
  }

  /** create -> poll -> return the finished task plus the computed list cost. */
  async generateVideo(input: HappyWanCreateInput): Promise<{
    task: HappyWanTask;
    costUsd: number;
    model: HappyWanModel;
    resolution: HappyWanResolution;
  }> {
    if (input.duration === -1) {
      throw new HappyWanError("Batch generation must pass an explicit duration (never -1).", {
        code: "invalid_duration",
      });
    }
    const model = input.model ?? this.config.defaultModel;
    const resolution = input.resolution ?? this.config.defaultResolution;
    const { taskId } = await this.createTask(input);
    const task = await this.waitForTask(taskId);
    if (!task.videoUrl) {
      throw new HappyWanError("HappyWan succeeded without a video_url.", { code: "missing_video_url" });
    }
    const costUsd = estimateHappyWanCostUsd({
      region: this.config.region,
      model,
      resolution,
      outputSeconds: task.usage?.outputVideoSeconds ?? input.duration,
      inputVideoSeconds: task.usage?.inputVideoSeconds ?? 0,
    });
    return { task, costUsd, model, resolution };
  }

  private async request(
    path: string,
    init: { method: "GET" | "POST"; headers?: Record<string, string>; body?: string },
  ): Promise<{ status: number; json: unknown }> {
    const url = `${this.config.baseUrl}${path}`;
    let attempt = 0;
    // Retries are for transport and throttling only: a 4xx validation error is
    // the caller's bug and should surface immediately.
    for (;;) {
      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method: init.method,
          headers: {
            Authorization: `Bearer ${this.config.apiKey}`,
            "Content-Type": "application/json",
            ...init.headers,
          },
          body: init.body,
        });
      } catch (error) {
        if (attempt >= this.maxRetries) {
          throw new HappyWanError(`HappyWan request failed: ${(error as Error).message}`, {
            code: "network_error",
            retryable: true,
          });
        }
        await sleep(this.retryDelayMs * 2 ** attempt);
        attempt += 1;
        continue;
      }

      const text = await response.text();
      let json: unknown = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = { raw: text.slice(0, 500) };
      }

      if (response.ok) return { status: response.status, json };

      const retryAfterHeader = response.headers.get("retry-after");
      const retryAfterMs = retryAfterHeader ? Number(retryAfterHeader) * 1000 : 0;
      if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
        await sleep(Math.max(retryAfterMs, this.retryDelayMs * 2 ** attempt));
        attempt += 1;
        continue;
      }

      const parsedError = z
        .object({ code: z.string().optional(), message: z.string().optional() })
        .safeParse(json);
      throw new HappyWanError(
        parsedError.success && parsedError.data.message
          ? `HappyWan ${response.status}: ${parsedError.data.message}`
          : `HappyWan request failed with HTTP ${response.status}.`,
        {
          code: parsedError.success ? parsedError.data.code ?? "http_error" : "http_error",
          status: response.status,
          retryable: isRetryableStatus(response.status),
        },
      );
    }
  }
}

/** Stream the 24h-valid mp4 to disk atomically (temp file + rename). */
export async function downloadVideo(url: string, filePath: string, fetchImpl: FetchLike = fetch): Promise<void> {
  const response = await fetchImpl(url);
  if (!response.ok || !response.body) {
    throw new HappyWanError(`Could not download the generated video (HTTP ${response.status}).`, {
      status: response.status,
      code: "download_failed",
    });
  }
  await mkdir(dirname(filePath), { recursive: true });
  const temp = `${filePath}.part`;
  await streamPipeline(Readable.fromWeb(response.body as never), createWriteStream(temp));
  await rename(temp, filePath);
}

/**
 * Record list cost in the shared ai_usage ledger so the existing daily budget
 * guard (AI_DAILY_BUDGET_USD) also covers video generation. Best-effort: a
 * standalone generator run should not fail because the database is unreachable.
 */
export async function recordVideoUsage(input: {
  job: string;
  model: HappyWanModel;
  costUsd: number;
  durationSeconds: number;
  repoId?: string | null;
}): Promise<void> {
  try {
    const { db } = await import("@/server/db");
    const { aiUsage } = await import("@/server/db/schema");
    await db.insert(aiUsage).values({
      job: input.job,
      model: input.model,
      // Token columns are used by the LLM cost table; video billing is per
      // second, so the cost is written directly and tokens stay 0.
      inputTokens: Math.round(input.durationSeconds),
      outputTokens: 0,
      costUsd: input.costUsd.toFixed(5),
      repoId: input.repoId ?? null,
    });
  } catch (error) {
    console.warn(`[happywan] could not record usage in the database: ${(error as Error).message}`);
  }
}

/** Human-readable summary line for logs and CLI output. */
export function describeHappyWanTask(task: HappyWanTask, costUsd: number): string {
  const seconds = task.usage?.outputVideoSeconds ?? 0;
  return `${task.taskId.slice(0, 8)} · ${seconds.toFixed(1)}s · ${formatUsd(costUsd)}`;
}
