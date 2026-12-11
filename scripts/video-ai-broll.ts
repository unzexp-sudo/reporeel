import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { execFile } from "node:child_process";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import {
  assertHappyWanSpendPolicy,
  estimateHappyWanCostUsd,
  formatUsd,
  isHappyWanConfigured,
  outputRateUsdPerSecond,
  readHappyWanConfig,
  readHappyWanSpendPolicy,
  HAPPYWAN_VERTICAL_PIXELS,
  type HappyWanConfig,
  type HappyWanModel,
  type HappyWanResolution,
} from "@/config/video-ai";
import {
  buildCreateTaskBody,
  downloadVideo,
  HappyWanClient,
  recordVideoUsage,
  type HappyWanCreateInput,
} from "@/server/ai/happywan";

const exec = promisify(execFile);
const FFMPEG = process.env.FFMPEG_BIN || "ffmpeg";

/**
 * Generate the reusable AI ambient-plate library with HappyWan.
 *
 *   npx tsx scripts/video-ai-broll.ts --plan marketing/video/ai-broll.plan.json --dry-run
 *   npx tsx scripts/video-ai-broll.ts --plan marketing/video/ai-broll.plan.json --limit 3
 *
 * Plates are 5-second, silent, 9:16 ambient shots generated once and reused
 * across every video (looped / re-cropped / colour-graded in Remotion), which
 * is what keeps the per-video cost near zero. See docs/VIDEO-AI-PIPELINE.md.
 */

const plateSchema = z.object({
  id: z.string().min(1).regex(/^[a-z0-9-]+$/),
  /** Which template slot the plate can fill (hook / beat / transition / cta). */
  role: z.enum(["hook", "beat", "transition", "cta"]).default("beat"),
  prompt: z.string().min(20).max(4000),
  durationSeconds: z.number().min(2).max(45).optional(),
  resolution: z.enum(["480P", "720P", "1080P"]).optional(),
  /** Optional reference image URL (first frame); skipped for pure T2V plates. */
  firstFrameUrl: z.string().url().optional(),
});

const planSchema = z.object({
  version: z.literal(1),
  notes: z.string().optional(),
  defaults: z
    .object({
      model: z.enum(["happywan", "happywan-prime", "happywan-prime-us"]).default("happywan"),
      resolution: z.enum(["480P", "720P", "1080P"]).default("720P"),
      ratio: z.enum(["adaptive", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]).default("9:16"),
      durationSeconds: z.number().min(2).max(45).default(5),
      /** Build a seamless forward+reverse loop and extend it to this length. */
      loopToSeconds: z.number().min(5).max(60).optional(),
    })
    .optional(),
  plates: z.array(plateSchema).min(1).max(120),
});

type Plan = z.infer<typeof planSchema>;

type ResolvedDefaults = {
  model: HappyWanModel;
  resolution: HappyWanResolution;
  ratio: "adaptive" | "21:9" | "16:9" | "4:3" | "1:1" | "3:4" | "9:16";
  durationSeconds: number;
  loopToSeconds: number | undefined;
};

function resolveDefaults(plan: Plan): ResolvedDefaults {
  return {
    model: (plan.defaults?.model ?? "happywan") as HappyWanModel,
    resolution: (plan.defaults?.resolution ?? "720P") as HappyWanResolution,
    ratio: plan.defaults?.ratio ?? "9:16",
    durationSeconds: plan.defaults?.durationSeconds ?? 5,
    loopToSeconds: plan.defaults?.loopToSeconds,
  };
}

type Args = {
  plan: string;
  out: string;
  dryRun: boolean;
  limit: number | null;
  concurrency: number;
  force: boolean;
  maxCostUsd: number;
  recordUsage: boolean;
  videosPerDay: number;
  allowOther: boolean;
};

function parseArgs(argv: string[]): Args {
  const args: Args = {
    plan: "marketing/video/ai-broll.plan.json",
    out: ".local-media/remotion/ai-broll",
    dryRun: false,
    limit: null,
    concurrency: 2,
    force: false,
    maxCostUsd: 30,
    recordUsage: false,
    videosPerDay: 16,
    allowOther: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      i += 1;
      return value;
    };
    switch (arg) {
      case "--plan":
        args.plan = next();
        break;
      case "--out":
        args.out = next();
        break;
      case "--dry-run":
        args.dryRun = true;
        break;
      case "--limit":
        args.limit = Number(next());
        break;
      case "--concurrency":
        args.concurrency = Math.max(1, Math.min(8, Number(next())));
        break;
      case "--force":
        args.force = true;
        break;
      case "--max-cost":
        args.maxCostUsd = Number(next());
        break;
      case "--record-usage":
        args.recordUsage = true;
        break;
      case "--videos-per-day":
        args.videosPerDay = Number(next());
        break;
      case "--allow-other":
        // Explicit exception to the cheap-defaults policy (prime / 1080P / long clips).
        args.allowOther = true;
        break;
      case "--help":
      case "-h":
        console.log(
          [
            "Usage: npx tsx scripts/video-ai-broll.ts [options]",
            "",
            "  --plan <path>          plate plan JSON (default marketing/video/ai-broll.plan.json)",
            "  --out <dir>            output directory (default .local-media/remotion/ai-broll)",
            "  --dry-run              print request bodies + cost estimate, call nothing",
            "  --limit <n>            generate only the first n plates",
            "  --concurrency <n>      parallel tasks (default 2, max 8)",
            "  --force                regenerate plates that already exist",
            "  --max-cost <usd>       refuse to start above this list-cost estimate (default 30)",
            "  --record-usage         write cost rows into ai_usage (needs DATABASE_URL)",
            "  --videos-per-day <n>   projection for the cost summary (default 16)",
            "  --allow-other          bypass the standard-tier 720P policy (explicit exception)",
            "",
          ].join("\n"),
        );
        process.exit(0);
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function plateInput(
  defaults: ResolvedDefaults,
  plate: Plan["plates"][number],
  config: Pick<HappyWanConfig, "defaultModel" | "defaultResolution">,
): HappyWanCreateInput {
  const model = (defaults.model ?? config.defaultModel) as HappyWanModel;
  const resolution = (plate.resolution ?? defaults.resolution ?? config.defaultResolution) as HappyWanResolution;
  return {
    prompt: plate.prompt,
    duration: plate.durationSeconds ?? defaults.durationSeconds,
    model,
    resolution,
    ratio: defaults.ratio,
    audio: false,
    ...(plate.firstFrameUrl
      ? { media: [{ type: "first_frame" as const, url: plate.firstFrameUrl }] }
      : {}),
  };
}

/** Build a seamless loop: forward + reversed, then repeat to the target length. */
async function buildLoop(inputPath: string, outputPath: string, seconds: number): Promise<void> {
  const tempDir = `${outputPath}.work`;
  await mkdir(tempDir, { recursive: true });
  const reversed = join(tempDir, "reversed.mp4");
  const joined = join(tempDir, "joined.mp4");
  try {
    await exec(FFMPEG, ["-y", "-i", inputPath, "-vf", "reverse", "-an", reversed], { maxBuffer: 64 * 1024 * 1024 });
    await exec(
      FFMPEG,
      [
        "-y",
        "-i", inputPath,
        "-i", reversed,
        "-filter_complex",
        "[0:v][1:v]concat=n=2:v=1:a=0,scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30,format=yuv420p[v]",
        "-map", "[v]",
        "-an",
        "-c:v", "libx264",
        "-crf", "20",
        "-preset", "veryfast",
        "-movflags", "+faststart",
        joined,
      ],
      { maxBuffer: 64 * 1024 * 1024 },
    );
    await exec(
      FFMPEG,
      [
        "-y",
        "-stream_loop", "-1",
        "-i", joined,
        "-t", String(seconds),
        "-c", "copy",
        "-an",
        "-movflags", "+faststart",
        outputPath,
      ],
      { maxBuffer: 64 * 1024 * 1024 },
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const planPath = resolve(args.plan);
  const plan = planSchema.parse(JSON.parse(await readFile(planPath, "utf8")));
  const defaults = resolveDefaults(plan);
  // Cheap-defaults guard: every batch run is standard-tier 720P unless the
  // operator explicitly opts out here or via HAPPYWAN_ALLOW_OTHER=true.
  const policy = readHappyWanSpendPolicy();
  const effectivePolicy = args.allowOther ? { ...policy, allowOther: true } : policy;
  for (const plate of plan.plates) {
    assertHappyWanSpendPolicy(
      {
        model: defaults.model,
        resolution: (plate.resolution ?? defaults.resolution) as HappyWanResolution,
        durationSeconds: plate.durationSeconds ?? defaults.durationSeconds,
      },
      effectivePolicy,
    );
  }
  const outDir = resolve(args.out);

  const configured = isHappyWanConfigured();
  const region = (process.env.HAPPYWAN_REGION || "ap-southeast-1") as HappyWanConfig["region"];
  const pricingModel = defaults.model;

  let config: HappyWanConfig;
  if (configured) {
    config = readHappyWanConfig();
  } else {
    config = {
      apiKey: "<dry-run>",
      workspaceId: process.env.HAPPYWAN_WORKSPACE_ID ?? "<workspace>",
      region,
      baseUrl: `https://${process.env.HAPPYWAN_WORKSPACE_ID ?? "<workspace>"}.${region}.maas.aliyuncs.com`,
      defaultModel: pricingModel,
      defaultResolution: defaults.resolution,
    };
  }

  const selected = args.limit ? plan.plates.slice(0, args.limit) : plan.plates;

  // Cost table for the whole plan before spending anything.
  let totalEstimate = 0;
  console.log(`[happywan] plan ${planPath} — ${selected.length} plate(s), region ${region}, model ${pricingModel}`);
  console.log("  id                       resolution  seconds  est. cost");
  for (const plate of selected) {
    const resolution = (plate.resolution ?? defaults.resolution) as HappyWanResolution;
    const seconds = plate.durationSeconds ?? defaults.durationSeconds;
    const cost = estimateHappyWanCostUsd({
      region,
      model: pricingModel,
      resolution,
      outputSeconds: seconds,
    });
    totalEstimate += cost;
    console.log(`  ${plate.id.padEnd(24)} ${resolution.padEnd(11)} ${String(seconds).padStart(6)}s  ${formatUsd(cost)}`);
  }
  const pixels = HAPPYWAN_VERTICAL_PIXELS[defaults.resolution];
  console.log(
    `  total ${formatUsd(totalEstimate)} · ${defaults.ratio} (${pixels.width}x${pixels.height} at ${defaults.resolution})` +
      ` · ${formatUsd(outputRateUsdPerSecond(region, pricingModel, defaults.resolution))}/s`,
  );

  if (totalEstimate > args.maxCostUsd) {
    throw new Error(
      `Plan estimate ${formatUsd(totalEstimate)} exceeds --max-cost ${formatUsd(args.maxCostUsd)}. Lower --limit or the plate count.`,
    );
  }

  if (args.dryRun || !configured) {
    console.log("");
    if (!configured) {
      console.log("[happywan] no API key configured — running as a dry run (nothing will be generated).");
      console.log("  set HAPPYWAN_API_KEY / DASHSCOPE_API_KEY and HAPPYWAN_WORKSPACE_ID to generate for real.");
      console.log("");
    }
    const sample = selected.slice(0, 3);
    for (const plate of sample) {
      const body = buildCreateTaskBody(plateInput(defaults, plate, config), config);
      console.log(`  POST ${config.baseUrl}/api/v1/services/aigc/video-generation/video-synthesis`);
      console.log(`  header X-DashScope-Async: enable`);
      console.log(`  body ${JSON.stringify(body)}`);
      console.log("");
    }
    return;
  }

  await mkdir(outDir, { recursive: true });
  const client = new HappyWanClient({ config });

  type Generated = {
    id: string;
    role: "hook" | "beat" | "transition" | "cta";
    file: string;
    loopFile?: string;
    taskId: string;
    costUsd: number;
    prompt: string;
    resolution: HappyWanResolution;
    durationSeconds: number;
    usage: unknown;
  };
  const generated: Generated[] = [];
  const failures: { id: string; error: string }[] = [];
  const queue = [...selected];
  let inFlight = 0;
  let done = 0;
  const startedAt = Date.now();

  async function runOne(plate: Plan["plates"][number]) {
    const resolution = (plate.resolution ?? defaults.resolution) as HappyWanResolution;
    const seconds = plate.durationSeconds ?? defaults.durationSeconds;
    const outputPath = join(outDir, `${plate.id}.mp4`);
    if (!args.force && (await exists(outputPath))) {
      console.log(`  [skip] ${plate.id} (already generated)`);
      done += 1;
      return;
    }
    try {
      const input = plateInput(defaults, plate, config);
      const result = await client.generateVideo(input);
      if (!result.task.videoUrl) throw new Error("no video_url");
      await downloadVideo(result.task.videoUrl, outputPath);
      let loopFile: string | undefined;
      const loopTo = defaults.loopToSeconds;
      if (loopTo) {
        loopFile = join(outDir, `${plate.id}.loop.mp4`);
        await buildLoop(outputPath, loopFile, loopTo);
      }
      generated.push({
        id: plate.id,
        file: outputPath,
        loopFile,
        taskId: result.task.taskId,
        role: plate.role,
        costUsd: result.costUsd,
        prompt: plate.prompt,
        resolution,
        durationSeconds: result.task.usage?.outputVideoSeconds ?? seconds,
        usage: result.task.usage,
      });
      if (args.recordUsage) {
        await recordVideoUsage({
          job: "video.broll",
          model: result.model,
          costUsd: result.costUsd,
          durationSeconds: result.task.usage?.outputVideoSeconds ?? seconds,
        });
      }
      done += 1;
      console.log(
        `  [${done}/${selected.length}] ${plate.id} ✓ ${result.task.usage?.outputVideoSeconds.toFixed(1) ?? seconds}s ${formatUsd(result.costUsd)}`,
      );
    } catch (error) {
      failures.push({ id: plate.id, error: (error as Error).message });
      done += 1;
      console.log(`  [${done}/${selected.length}] ${plate.id} ✗ ${(error as Error).message}`);
    }
  }

  await new Promise<void>((resolveAll) => {
    const pump = () => {
      if (inFlight === 0 && queue.length === 0) return resolveAll();
      while (inFlight < args.concurrency && queue.length > 0) {
        const plate = queue.shift()!;
        inFlight += 1;
        void runOne(plate).finally(() => {
          inFlight -= 1;
          pump();
        });
      }
    };
    pump();
  });

  const wallSeconds = (Date.now() - startedAt) / 1000;
  const spent = generated.reduce((sum, item) => sum + item.costUsd, 0);
  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    planPath,
    region,
    model: pricingModel,
    defaults,
    plates: generated,
    failures,
    totals: {
      generated: generated.length,
      failed: failures.length,
      costUsd: Math.round(spent * 10_000) / 10_000,
      wallSeconds: Math.round(wallSeconds * 10) / 10,
    },
  };
  const manifestPath = join(outDir, "manifest.json");
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

  const perVideo = spent > 0 ? spent / generated.length : 0;
  console.log("");
  console.log(`[happywan] done: ${generated.length} generated, ${failures.length} failed, ${formatUsd(spent)} spent, ${wallSeconds.toFixed(0)}s wall`);
  console.log(`  manifest: ${manifestPath}`);
  console.log(
    `  library amortised over ${args.videosPerDay} videos/day for a month: ${formatUsd(perVideo)} per plate, ` +
      `${formatUsd((spent / 30 / Math.max(args.videosPerDay, 1)))}/video if every plate is used once per day`,
  );
  if (failures.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`[happywan] ${(error as Error).message}`);
  process.exit(1);
});
