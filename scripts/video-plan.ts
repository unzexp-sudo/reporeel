import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { planRender, planToCompositionProps, videoTemplateSchema, libraryManifestSchema } from "@/server/video/planner";
import { readHappyWanSpendPolicy } from "@/config/video-ai";

/**
 * Build the render plan for one repo from the standard template + the reusable
 * plate library. No API calls, no money: this is the deterministic step that
 * decides which already-generated plate fills each slot, whether a hero shot is
 * justified, and what the video costs.
 *
 *   npx tsx scripts/video-plan.ts --repo ollama/ollama --stars 120000 --delta7d 900
 *   npx tsx scripts/video-plan.ts --repo owner/repo --json --out .local-media/plans/owner-repo.json
 */

type Args = {
  repo: string | null;
  stars: number;
  starsDelta7d: number;
  featured: boolean;
  template: string;
  library: string | null;
  planFallback: string;
  usage: string | null;
  writeUsage: boolean;
  budgetUsd: number;
  allowHero: boolean;
  libraryAmortizedUsd: number;
  json: boolean;
  out: string | null;
};

function parseArgs(argv: string[]): Args {
  const args: Args = {
    repo: null,
    stars: 0,
    starsDelta7d: 0,
    featured: false,
    template: "marketing/video/templates/main-30s.v1.json",
    library: null,
    planFallback: "marketing/video/ai-broll.plan.json",
    usage: null,
    writeUsage: false,
    budgetUsd: 1.5,
    allowHero: false,
    libraryAmortizedUsd: 0,
    json: false,
    out: null,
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
      case "--repo":
        args.repo = next();
        break;
      case "--stars":
        args.stars = Number(next());
        break;
      case "--delta7d":
        args.starsDelta7d = Number(next());
        break;
      case "--featured":
        args.featured = true;
        break;
      case "--template":
        args.template = next();
        break;
      case "--library":
        args.library = next();
        break;
      case "--usage":
        args.usage = next();
        break;
      case "--write-usage":
        args.writeUsage = true;
        break;
      case "--budget":
        args.budgetUsd = Number(next());
        break;
      case "--allow-hero":
        args.allowHero = true;
        break;
      case "--library-amortized":
        args.libraryAmortizedUsd = Number(next());
        break;
      case "--json":
        args.json = true;
        break;
      case "--out":
        args.out = next();
        break;
      case "--help":
      case "-h":
        console.log(
          [
            "Usage: npx tsx scripts/video-plan.ts --repo owner/name [options]",
            "",
            "  --repo <owner/name>     repo being reviewed (required)",
            "  --stars <n>             star count (default 0)",
            "  --delta7d <n>           stars gained in 7 days (default 0)",
            "  --featured              launch-tier repo; allows the optional hero shot",
            "  --template <path>       default marketing/video/templates/main-30s.v1.json",
            "  --library <path>        manifest.json from the generator (default: auto-detect)",
            "  --usage <path>          plate usage counts JSON (rotation)",
            "  --write-usage           persist updated usage counts",
            "  --budget <usd>          per-video ceiling (default 1.50)",
            "  --allow-hero            let flagged repos spend on one hero shot",
            "  --library-amortized <usd>  per-video share of the one-off library cost",
            "  --json                  print the plan as JSON",
            "  --out <path>            write the plan JSON to a file",
            "",
            "Defaults come from HAPPYWAN_MODEL / HAPPYWAN_RESOLUTION (standard, 720P).",
          ].join("\n"),
        );
        process.exit(0);
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!args.repo) throw new Error("--repo owner/name is required");
  return args;
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(resolve(path), "utf8"));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const [owner, name] = args.repo!.split("/");
  if (!owner || !name) throw new Error("--repo must be owner/name");

  const template = videoTemplateSchema.parse(await readJson(args.template));

  // Prefer the generated manifest; fall back to the library plan (ids only) so
  // a plan can be produced before the first generation run.
  let library;
  const candidates = [
    args.library,
    ".local-media/remotion/ai-broll/manifest.json",
    args.planFallback,
  ].filter(Boolean) as string[];
  let librarySource = "";
  for (const candidate of candidates) {
    try {
      const raw = (await readJson(candidate)) as { plates?: unknown };
      if (Array.isArray(raw.plates)) {
        library = libraryManifestSchema.parse({
          plates: raw.plates.map((plate) => {
            const entry = plate as { id?: string; role?: string; file?: string; loopFile?: string; durationSeconds?: number };
            return {
              id: String(entry.id ?? ""),
              role: (entry.role ?? "beat") as "hook" | "beat" | "transition" | "cta",
              file: entry.file,
              loopFile: entry.loopFile,
              durationSeconds: entry.durationSeconds ?? 5,
            };
          }),
        });
        librarySource = candidate;
        break;
      }
    } catch {
      // try the next candidate
    }
  }
  if (!library) {
    throw new Error(
      "No plate library found. Run scripts/video-ai-broll.ts (or pass --library <manifest.json>) so the template has plates to place.",
    );
  }

  const usage = args.usage ? ((await readJson(args.usage)) as Record<string, number>) : {};
  const policy = readHappyWanSpendPolicy();

  const plan = planRender({
    template,
    library,
    repo: {
      owner,
      name,
      stars: args.stars,
      starsDelta7d: args.starsDelta7d,
      featured: args.featured,
    },
    budgetUsd: args.budgetUsd,
    allowHero: args.allowHero,
    libraryAmortizedUsd: args.libraryAmortizedUsd,
    policy,
    usage,
  });

  if (args.writeUsage && args.usage) {
    await writeFile(resolve(args.usage), JSON.stringify(plan.usageNext, null, 2), "utf8");
  }
  if (args.out) {
    await writeFile(resolve(args.out), JSON.stringify({ plan, composition: planToCompositionProps(plan) }, null, 2), "utf8");
  }

  if (args.json) {
    console.log(JSON.stringify({ plan, composition: planToCompositionProps(plan), librarySource }, null, 2));
    return;
  }

  console.log(`[plan] ${plan.repoSlug} · template ${plan.templateId} · ${plan.durationSeconds}s · library: ${librarySource}`);
  console.log("");
  console.log("  segment        role        seconds   layer       plate");
  for (const segment of plan.segments) {
    const plate = plan.hero.enabled && plan.hero.segmentId === segment.id ? "HERO (generated)" : segment.plateId ?? "—";
    console.log(
      `  ${segment.id.padEnd(14)} ${segment.role.padEnd(11)} ${String(segment.startSeconds).padStart(3)}-${String(segment.endSeconds).padEnd(4)} ${segment.layer.padEnd(11)} ${plate}`,
    );
  }
  console.log("");
  console.log(`  hero shot: ${plan.hero.enabled ? `yes (${plan.hero.durationSeconds}s, ${plan.hero.resolution}, ${plan.hero.model})` : "no"} — ${plan.hero.reason}`);
  console.log(
    `  cost: hero ${plan.cost.heroUsd.toFixed(2)} + library share ${plan.cost.libraryUsd.toFixed(2)} = ` +
      `${plan.cost.totalUsd.toFixed(2)} of ${plan.cost.budgetUsd.toFixed(2)} budget ${plan.cost.withinBudget ? "✓" : "✗"}`,
  );
  if (plan.warnings.length > 0) {
    console.log("  warnings:");
    for (const warning of plan.warnings) console.log(`    - ${warning}`);
  }
}

main().catch((error) => {
  console.error(`[plan] ${(error as Error).message}`);
  process.exit(1);
});
