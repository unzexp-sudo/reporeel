import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { PipelineScript } from "@/lib/validators/pipeline";
import { runFfprobe } from "@/server/media/ffmpeg";

const exec = promisify(execFile);

/** Remotion's public dir (see remotion.config.ts). Voice files land here. */
const PUBLIC_DIR = join(process.cwd(), ".local-media", "remotion");

/**
 * Render one script to a vertical MP4 through the Remotion CLI.
 *
 * Runs the same composition for every script, so a channel stays visually
 * consistent. When a voiceover buffer is supplied it is written into the
 * Remotion public dir, referenced by the composition, and removed afterwards;
 * the video is stretched to the narration length when the read runs long.
 *
 * The first render on a machine must have a browser available
 * (`npx remotion browser ensure`); the worker image installs it at build time.
 */
export async function renderScriptReel(input: {
  script: PipelineScript;
  repoSlug: string;
  stars: number;
  forks: number;
  voice?: Buffer | null;
}): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), "reel-"));
  let voicePath: string | null = null;

  try {
    let durationSeconds = input.script.durationSeconds;
    let voFile: string | null = null;

    if (input.voice && input.voice.byteLength > 0) {
      const name = `vo-${randomUUID()}.mp3`;
      await mkdir(join(PUBLIC_DIR, "vo"), { recursive: true });
      voicePath = join(PUBLIC_DIR, "vo", name);
      await writeFile(voicePath, input.voice);

      // Trust the narration over the estimate: the script is written to a word
      // budget, but the read still varies and a cut-off sentence is unusable.
      const probe = await runFfprobe(voicePath);
      durationSeconds = Math.max(input.script.durationSeconds, probe.durationMs / 1000 + 0.6);
      voFile = `vo/${name}`;
    }

    const propsPath = join(dir, "props.json");
    const outPath = join(dir, "out.mp4");
    await writeFile(
      propsPath,
      JSON.stringify({
        script: {
          hook: input.script.hook,
          beats: input.script.beats,
          hashtags: input.script.hashtags,
        },
        durationSeconds,
        voFile,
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
    if (voicePath) await rm(voicePath, { force: true });
  }
}
