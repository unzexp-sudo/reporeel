import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { stat } from "node:fs/promises";

/**
 * Thin, shell-free ffmpeg / ffprobe wrapper (spec section 10). Every invocation
 * passes arguments as an array so no shell interpolation is ever involved. The
 * worker image ships the real binaries; locally we prefer Homebrew's install.
 */

const KNOWN_PATHS = [
  "/opt/homebrew/bin",
  "/usr/local/bin",
  "/usr/bin",
] as const;

function resolveBinary(name: string): string {
  for (const dir of KNOWN_PATHS) {
    const candidate = dir + "/" + name;
    if (existsSync(candidate)) return candidate;
  }
  // Fall back to PATH resolution inside spawn (no shell involved).
  return name;
}

export function ffmpegBin(): string {
  return resolveBinary("ffmpeg");
}

export function ffprobeBin(): string {
  return resolveBinary("ffprobe");
}

/** True when an ffmpeg binary is discoverable on this machine. */
export function ffmpegAvailable(): boolean {
  return KNOWN_PATHS.some((dir) => existsSync(dir + "/ffmpeg"));
}

export type FfmpegError = Error & { code?: number; stderr?: string };

function runBinary(
  binary: string,
  args: string[],
  options?: { timeoutMs?: number },
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timeoutMs = options?.timeoutMs ?? 5 * 60 * 1000;
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      const error = new Error("ffmpeg timed out after " + timeoutMs + "ms") as FfmpegError;
      error.code = 124;
      error.stderr = stderr.slice(-4000);
      reject(error);
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error: Error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        const error = new Error(
          binary + " exited with code " + String(code) + ": " + stderr.slice(-2000),
        ) as FfmpegError;
        error.code = code ?? undefined;
        error.stderr = stderr.slice(-4000);
        reject(error);
      }
    });
  });
}

/** Run ffmpeg. Throws with the stderr tail on a non-zero exit. */
export async function runFfmpeg(args: string[], options?: { timeoutMs?: number }): Promise<void> {
  await runBinary(ffmpegBin(), ["-hide_banner", "-loglevel", "error", "-y", ...args], options);
}

export type ProbeStream = {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  duration?: string;
  sample_aspect_ratio?: string;
  display_aspect_ratio?: string;
};

export type ProbeResult = {
  durationMs: number;
  width: number;
  height: number;
  sizeBytes: number;
  hasVideo: boolean;
  hasAudio: boolean;
  videoCodec: string | null;
  audioCodec: string | null;
  aspectRatio: number;
};

/** Probe a media file and return the fields the media pipeline validates. */
export async function runFfprobe(filePath: string): Promise<ProbeResult> {
  const { stdout } = await runBinary(
    ffprobeBin(),
    [
      "-v",
      "error",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      filePath,
    ],
    { timeoutMs: 60_000 },
  );

  let parsed: { streams?: ProbeStream[]; format?: { duration?: string; size?: string } };
  try {
    parsed = JSON.parse(stdout) as typeof parsed;
  } catch {
    throw new Error("ffprobe returned invalid JSON for " + filePath);
  }

  const streams = parsed.streams ?? [];
  const video = streams.find((stream) => stream.codec_type === "video");
  const audio = streams.find((stream) => stream.codec_type === "audio");
  const durationSec = Number.parseFloat(parsed.format?.duration ?? "0");
  const sizeBytes = Number.parseInt(parsed.format?.size ?? "0", 10) || (await stat(filePath)).size;

  if (!video) {
    return {
      durationMs: Math.round(durationSec * 1000),
      width: 0,
      height: 0,
      sizeBytes,
      hasVideo: false,
      hasAudio: Boolean(audio),
      videoCodec: null,
      audioCodec: audio?.codec_name ?? null,
      aspectRatio: 0,
    };
  }

  const width = video.width ?? 0;
  const height = video.height ?? 0;
  const aspectRatio = height > 0 ? width / height : 0;

  return {
    durationMs: Math.round(durationSec * 1000),
    width,
    height,
    sizeBytes,
    hasVideo: true,
    hasAudio: Boolean(audio),
    videoCodec: video.codec_name ?? null,
    audioCodec: audio?.codec_name ?? null,
    aspectRatio,
  };
}
