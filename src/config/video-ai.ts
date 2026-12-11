/**
 * HappyWan (Alibaba Cloud Model Studio) configuration and cost model.
 *
 * Facts verified from the official docs on 2026-12-11:
 * - Async only: POST .../video-synthesis with X-DashScope-Async: enable, then
 *   poll GET .../api/v1/tasks/{task_id}.
 * - Workspace-specific host: {WorkspaceId}.{region}.maas.aliyuncs.com
 *   (the old dashscope.aliyuncs.com domain does NOT work for HappyWan).
 * - 480P / 720P / 1080P, 2-45s per clip, 24 fps, 9:16 supported, native audio
 *   on by default (we always turn it off: the channel uses ElevenLabs VO).
 * - Billing is per output video second (plus input video seconds when a
 *   reference_video is supplied), priced by output resolution.
 */

export type HappyWanRegion =
  | "ap-southeast-1" // Singapore (closest to the team)
  | "cn-beijing"
  | "ap-northeast-1" // Tokyo
  | "eu-central-1" // Frankfurt
  | "us-east-1" // Virginia
  | "cn-hongkong";

export type HappyWanResolution = "480P" | "720P" | "1080P";
export type HappyWanModel = "happywan" | "happywan-prime" | "happywan-prime-us";

export type HappyWanRatio = "adaptive" | "21:9" | "16:9" | "4:3" | "1:1" | "3:4" | "9:16";

export type HappyWanMediaType =
  | "first_frame"
  | "last_frame"
  | "reference_image"
  | "reference_video"
  | "reference_audio";

export type HappyWanReferenceTaskType = "auto" | "reference" | "edit" | "extend";

/** 9:16 output pixels per resolution tier (the channel master is 1080x1920). */
export const HAPPYWAN_VERTICAL_PIXELS: Record<HappyWanResolution, { width: number; height: number }> = {
  "480P": { width: 480, height: 854 },
  "720P": { width: 720, height: 1280 },
  "1080P": { width: 1080, height: 1920 },
};

/**
 * Alibaba Cloud Model Studio list prices, USD per output video second.
 * Singapore rates are the published international list; other regions are the
 * standard-tier global list. Prime costs 1.4x at 720P/1080P (0.068 at 480P).
 * Always confirm in the Model Studio console before a large run: these are
 * list prices, promotions change them.
 */
const SINGAPORE_OUTPUT_USD_PER_SECOND: Record<HappyWanModel, Record<HappyWanResolution, number>> = {
  happywan: { "480P": 0.05, "720P": 0.1, "1080P": 0.2 },
  "happywan-prime": { "480P": 0.068, "720P": 0.14, "1080P": 0.28 },
  "happywan-prime-us": { "480P": 0.068, "720P": 0.14, "1080P": 0.28 },
};

const GLOBAL_OUTPUT_USD_PER_SECOND: Record<HappyWanModel, Record<HappyWanResolution, number>> = {
  happywan: { "480P": 0.041256, "720P": 0.082513, "1080P": 0.165025 },
  // Prime is not published for every region; use the Singapore premium on top
  // of the standard rate so estimates stay conservative.
  "happywan-prime": { "480P": 0.0561, "720P": 0.1122, "1080P": 0.2244 },
  "happywan-prime-us": { "480P": 0.0561, "720P": 0.1122, "1080P": 0.2244 },
};

export function outputRateUsdPerSecond(
  region: HappyWanRegion,
  model: HappyWanModel,
  resolution: HappyWanResolution,
): number {
  const table = region === "ap-southeast-1" ? SINGAPORE_OUTPUT_USD_PER_SECOND : GLOBAL_OUTPUT_USD_PER_SECOND;
  return table[model][resolution];
}

/**
 * Prime bills input reference-video seconds at 60% of its output rate; standard
 * bills them at 100%. Text-to-video / image-to-video have no input seconds.
 */
export function inputVideoRateUsdPerSecond(
  region: HappyWanRegion,
  model: HappyWanModel,
  resolution: HappyWanResolution,
): number {
  const output = outputRateUsdPerSecond(region, model, resolution);
  return model === "happywan" ? output : output * 0.6;
}

export function estimateHappyWanCostUsd(input: {
  region: HappyWanRegion;
  model: HappyWanModel;
  resolution: HappyWanResolution;
  outputSeconds: number;
  inputVideoSeconds?: number;
}): number {
  const output = input.outputSeconds * outputRateUsdPerSecond(input.region, input.model, input.resolution);
  const inputVideo =
    (input.inputVideoSeconds ?? 0) * inputVideoRateUsdPerSecond(input.region, input.model, input.resolution);
  return Math.round((output + inputVideo) * 10_000) / 10_000;
}

/** Format a USD amount for logs and cost tables. */
export function formatUsd(amount: number): string {
  return `$${amount.toFixed(amount < 1 ? 4 : 2)}`;
}

export function formatSeconds(seconds: number): string {
  return `${seconds.toFixed(1)}s`;
}

export type HappyWanConfig = {
  apiKey: string;
  workspaceId: string;
  region: HappyWanRegion;
  /** Base host without a trailing slash. */
  baseUrl: string;
  defaultModel: HappyWanModel;
  defaultResolution: HappyWanResolution;
};

const REGIONS: ReadonlySet<string> = new Set<HappyWanRegion>([
  "ap-southeast-1",
  "cn-beijing",
  "ap-northeast-1",
  "eu-central-1",
  "us-east-1",
  "cn-hongkong",
]);

/** The API key must belong to the same region as the workspace host. */
export type HappyWanEnv = Record<string, string | undefined>;

export function readHappyWanConfig(env: HappyWanEnv = process.env): HappyWanConfig {
  const apiKey = env.HAPPYWAN_API_KEY || env.DASHSCOPE_API_KEY || "";
  const workspaceId = env.HAPPYWAN_WORKSPACE_ID || "";
  const region = (env.HAPPYWAN_REGION || "ap-southeast-1") as HappyWanRegion;
  const defaultModel = (env.HAPPYWAN_MODEL || "happywan-prime") as HappyWanModel;
  const defaultResolution = (env.HAPPYWAN_RESOLUTION || "720P") as HappyWanResolution;

  if (!apiKey) {
    throw new Error(
      "HappyWan needs an API key: set HAPPYWAN_API_KEY (or DASHSCOPE_API_KEY) from the Model Studio console.",
    );
  }
  if (!REGIONS.has(region)) {
    throw new Error(`HAPPYWAN_REGION "${region}" is not a supported HappyWan region.`);
  }
  if (!workspaceId && !env.HAPPYWAN_BASE_URL) {
    throw new Error(
      "HappyWan needs HAPPYWAN_WORKSPACE_ID (Model Studio console -> Workspace) so the request goes to " +
        "{WorkspaceId}.{region}.maas.aliyuncs.com. The shared dashscope host does not serve HappyWan.",
    );
  }

  const baseUrl = (env.HAPPYWAN_BASE_URL || `https://${workspaceId}.${region}.maas.aliyuncs.com`).replace(/\/$/, "");
  return { apiKey, workspaceId, region, baseUrl, defaultModel, defaultResolution };
}

export function isHappyWanConfigured(env: HappyWanEnv = process.env): boolean {
  return Boolean((env.HAPPYWAN_API_KEY || env.DASHSCOPE_API_KEY) && (env.HAPPYWAN_WORKSPACE_ID || env.HAPPYWAN_BASE_URL));
}
