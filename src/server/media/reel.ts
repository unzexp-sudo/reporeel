import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { PipelineScript } from "@/lib/validators/pipeline";

const exec = promisify(execFile);

/**
 * Render one script to a vertical MP4 through the Remotion CLI.
 *
 * Runs the same composition for every script, so a channel stays visually
 * consistent. The first render on a machine must have a browser available
 * (`npx remotion browser ensure`); the worker image installs it at build time.
 */
export async function renderScriptReel(input: {
  script: PipelineScript;
  repoSlug: string;
  stars: number;
  forks: number;
}): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), "reel-"));
  try {
    const propsPath = join(dir, "props.json");
    const outPath = join(dir, "out.mp4");
    await writeFile(
      propsPath,
      JSON.stringify({
        script: {
          hook: input.script.hook,
          beats: input.script.beats,
          durationSeconds: input.script.durationSeconds,
          hashtags: input.script.hashtags,
        },
        repoSlug: input.repoSlug,
        stars: input.stars,
        forks: input.forks,
      }),
      "utf8",
    );

    const bin = join(process.cwd(), "node_modules", ".bin", "remotion");
    await exec(
      bin,
      [
        "render",
        "remotion/index.ts",
        "ScriptReel",
        outPath,
        `--props=${propsPath}`,
        "--codec=h264",
        "--concurrency=1",
        "--log=error",
      ],
      { timeout: 20 * 60_000, maxBuffer: 32 * 1024 * 1024 },
    );

    return await readFile(outPath);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
