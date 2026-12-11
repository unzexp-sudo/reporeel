import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  buildProvenanceRecord,
  lintUgcContent,
  type ProvenanceRecord,
  type UgcActor,
  type UgcFormat,
  type UgcScript,
} from "@/server/video/ugc-policy";

/**
 * Policy gate for AI-UGC content. Run it on every script before generation:
 *
 *   npx tsx scripts/ugc-lint.ts --file .local-media/ugc/script.json
 *
 * Input JSON: { format, actor?, script, generation?, voice? }
 * Exits non-zero when a blocker is found, so a pipeline step can refuse to
 * generate or publish. See docs/AI-UGC-POLICY.md.
 */

type Args = {
  file: string | null;
  format: UgcFormat;
  json: boolean;
  out: string | null;
};

function parseArgs(argv: string[]): Args {
  const args: Args = { file: null, format: "ai_presenter", json: false, out: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      i += 1;
      return value;
    };
    switch (arg) {
      case "--file":
        args.file = next();
        break;
      case "--format":
        args.format = next() as UgcFormat;
        break;
      case "--json":
        args.json = true;
        break;
      case "--out":
        args.out = next();
        break;
      case "--help":
      case "-h":
        console.log("Usage: npx tsx scripts/ugc-lint.ts --file <script.json> [--format ai_presenter|real_creator|mascot|animated] [--json] [--out provenance.json]");
        process.exit(0);
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!args.file) throw new Error("--file is required (JSON with { format, actor?, script })");
  return args;
}

type InputFile = {
  format?: UgcFormat;
  actor?: UgcActor;
  script: UgcScript;
  generation?: ProvenanceRecord["generation"];
  voice?: ProvenanceRecord["voice"];
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const input = JSON.parse(await readFile(resolve(args.file!), "utf8")) as InputFile;
  const format = input.format ?? args.format;

  const result = lintUgcContent({ script: input.script, format, actor: input.actor });
  console.log(`[ugc-lint] ${format} · ${result.ok ? "PASS (warnings allowed)" : "BLOCKED"}`);
  for (const issue of result.blockers) console.log(`  BLOCKER ${issue.code}: ${issue.message}`);
  for (const issue of result.warnings) console.log(`  warning ${issue.code}: ${issue.message}`);
  if (result.requiredDisclosures.length > 0) {
    console.log("  required disclosures:");
    for (const disclosure of result.requiredDisclosures) console.log(`    - ${disclosure}`);
  }

  if (args.out) {
    if (!input.actor) throw new Error("--out needs an actor record to build provenance.");
    const provenance = buildProvenanceRecord({
      format,
      actor: input.actor,
      script: input.script,
      generation: input.generation ?? { tool: "unknown", model: "unknown" },
      voice: input.voice ?? { kind: "none", consented: Boolean(input.actor.hasConsentForm) },
      disclosures: result.requiredDisclosures,
    });
    await writeFile(resolve(args.out), JSON.stringify(provenance, null, 2), "utf8");
    console.log(`  provenance written to ${args.out}`);
  }

  if (args.json) console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exit(1);
}

main().catch((error) => {
  console.error(`[ugc-lint] ${(error as Error).message}`);
  process.exit(1);
});
