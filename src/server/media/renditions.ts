import { existsSync } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import sharp from "sharp";
import { brand } from "@/config/brand";
import { ffmpegAvailable, runFfmpeg } from "@/server/media/ffmpeg";
import { putObjectFromFile } from "@/server/media/storage";

/**
 * Rendition recipes (spec section 10). One source of truth for the media
 * pipeline and the fixture seed. ffmpeg arguments are always arrays.
 */

export const RENDITION_SPEC = {
  play720: { width: 720, height: 1280, crf: 23, audio: true },
  play480: { width: 480, height: 854, crf: 26, audio: true },
  preview: { width: 320, height: 568, crf: 28, audio: false, maxSeconds: 4, maxBytes: 700 * 1024 },
} as const;

export const POSTER_WIDTH = 720;
export const POSTER_HEIGHT = 1280;
export const POSTER_SM_WIDTH = 360;
export const POSTER_SM_HEIGHT = 640;

export type RenditionKind = "play720" | "play480" | "preview" | "poster" | "posterSm" | "download";

export type ProducedRendition = {
  kind: RenditionKind;
  key: string;
  filePath: string;
  contentType: string;
  sizeBytes: number;
  width: number;
  height: number;
};

export type ProduceResult = {
  renditions: ProducedRendition[];
  warnings: string[];
  durationMs: number;
  width: number;
  height: number;
};

function scalePadFilter(width: number, height: number): string {
  return (
    "scale=" + width + ":" + height + ":force_original_aspect_ratio=decrease," +
    "pad=" + width + ":" + height + ":(ow-iw)/2:(oh-ih)/2,setsar=1"
  );
}

function keyFor(videoId: string, name: string): string {
  return "videos/" + videoId + "/" + name;
}

async function fileSize(path: string): Promise<number> {
  return (await stat(path)).size;
}

async function ensureDir(path: string): Promise<void> {
  await mkdir(path, { recursive: true });
}

/**
 * Transcode a rendition of the input. When maxBytes is set and the result is
 * too large, re-encode at progressively higher CRF values (preview under
 * 700 KB per spec 10).
 */
async function transcode(
  inputPath: string,
  outputPath: string,
  spec: { width: number; height: number; crf: number; audio: boolean; maxSeconds?: number; maxBytes?: number },
): Promise<void> {
  const attempts = spec.maxBytes ? [spec.crf, spec.crf + 4, spec.crf + 8] : [spec.crf];
  for (const crf of attempts) {
    const args: string[] = [
      "-i",
      inputPath,
      "-vf",
      scalePadFilter(spec.width, spec.height),
      "-c:v",
      "libx264",
      "-profile:v",
      "main",
      "-crf",
      String(crf),
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
    ];
    if (spec.maxSeconds) args.push("-t", String(spec.maxSeconds));
    if (spec.audio) args.push("-c:a", "aac", "-b:a", "128k");
    else args.push("-an");
    args.push(outputPath);
    await runFfmpeg(args);
    if (!spec.maxBytes) return;
    const size = await fileSize(outputPath);
    if (size <= spec.maxBytes) return;
  }
}

/** Extract a single frame as PNG at posterTimeMs. */
async function extractFrame(inputPath: string, outputPath: string, posterTimeMs: number): Promise<void> {
  const t = (Math.max(0, posterTimeMs) / 1000).toFixed(3);
  await runFfmpeg([
    "-i",
    inputPath,
    "-ss",
    t,
    "-frames:v",
    "1",
    "-vf",
    scalePadFilter(POSTER_WIDTH, POSTER_HEIGHT),
    outputPath,
  ]);
}

/** Generate the poster WebP (720x1280) and small WebP (360x640) via sharp. */
async function makePosters(framePng: string, outDir: string, videoId: string): Promise<ProducedRendition[]> {
  const posterPath = join(outDir, "poster.webp");
  const posterSmPath = join(outDir, "poster_sm.webp");
  const frame = sharp(framePng);
  await frame.clone().resize(POSTER_WIDTH, POSTER_HEIGHT).webp({ quality: 80 }).toFile(posterPath);
  await frame.resize(POSTER_SM_WIDTH, POSTER_SM_HEIGHT).webp({ quality: 80 }).toFile(posterSmPath);
  return [
    {
      kind: "poster",
      key: keyFor(videoId, "poster.webp"),
      filePath: posterPath,
      contentType: "image/webp",
      sizeBytes: await fileSize(posterPath),
      width: POSTER_WIDTH,
      height: POSTER_HEIGHT,
    },
    {
      kind: "posterSm",
      key: keyFor(videoId, "poster_sm.webp"),
      filePath: posterSmPath,
      contentType: "image/webp",
      sizeBytes: await fileSize(posterSmPath),
      width: POSTER_SM_WIDTH,
      height: POSTER_SM_HEIGHT,
    },
  ];
}

/** Build the watermarked download from play_720 (spec 10: corner watermark). */
async function makeDownload(
  play720Path: string,
  outDir: string,
  videoId: string,
  width: number,
): Promise<ProducedRendition> {
  const watermarkPath = await ensureWatermarkFiles();
  const outputPath = join(outDir, "download.mp4");
  const wmWidth = Math.max(24, Math.round(width * brand.watermarkWidthPercent));
  const opacity = brand.watermarkOpacity;
  const filter =
    "[1:v]scale=" + wmWidth + ":-1[wm];" +
    "[wm]format=rgba,colorchannelmixer=aa=" + opacity.toFixed(2) + "[wm2];" +
    "[0:v][wm2]overlay=x=W-w-24:y=H-h-160[v]";
  await runFfmpeg([
    "-i",
    play720Path,
    "-i",
    watermarkPath,
    "-filter_complex",
    filter,
    "-map",
    "[v]",
    "-map",
    "0:a?",
    "-c:v",
    "libx264",
    "-profile:v",
    "main",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    outputPath,
  ]);
  return {
    kind: "download",
    key: keyFor(videoId, "download.mp4"),
    filePath: outputPath,
    contentType: "video/mp4",
    sizeBytes: await fileSize(outputPath),
    width: 720,
    height: 1280,
  };
}

export const WATERMARK_FILES = ["assets/watermark.png", "public/watermark.png"] as const;

/** Create the wordmark watermark with sharp if it is missing. */
export async function ensureWatermarkFiles(): Promise<string> {
  const target = WATERMARK_FILES[0];
  if (existsSync(target)) return target;
  const svg = Buffer.from(
    '<svg width="1600" height="320" xmlns="http://www.w3.org/2000/svg">' +
      '<text x="40" y="250" font-family="Helvetica, Arial, sans-serif" font-size="220" font-weight="bold" fill="#FFFFFF">' +
      brand.name +
      "</text></svg>",
  );
  const png = await sharp(svg).png().toBuffer();
  for (const file of WATERMARK_FILES) {
    await mkdir(dirname(file), { recursive: true });
    await sharp(png).toFile(file);
  }
  return target;
}

/** Produce every rendition for an input video into workDir. Callers upload. */
export async function produceRenditions(
  inputPath: string,
  workDir: string,
  opts: { videoId: string; posterTimeMs: number; width: number; height: number },
): Promise<ProduceResult> {
  if (!ffmpegAvailable()) {
    throw new Error("ffmpeg is not available; cannot produce renditions.");
  }
  await ensureDir(workDir);
  const renditions: ProducedRendition[] = [];

  const play720Path = join(workDir, "play_720.mp4");
  await transcode(inputPath, play720Path, {
    width: RENDITION_SPEC.play720.width,
    height: RENDITION_SPEC.play720.height,
    crf: RENDITION_SPEC.play720.crf,
    audio: true,
  });
  renditions.push({
    kind: "play720",
    key: keyFor(opts.videoId, "play_720.mp4"),
    filePath: play720Path,
    contentType: "video/mp4",
    sizeBytes: await fileSize(play720Path),
    width: RENDITION_SPEC.play720.width,
    height: RENDITION_SPEC.play720.height,
  });

  const play480Path = join(workDir, "play_480.mp4");
  await transcode(inputPath, play480Path, {
    width: RENDITION_SPEC.play480.width,
    height: RENDITION_SPEC.play480.height,
    crf: RENDITION_SPEC.play480.crf,
    audio: true,
  });
  renditions.push({
    kind: "play480",
    key: keyFor(opts.videoId, "play_480.mp4"),
    filePath: play480Path,
    contentType: "video/mp4",
    sizeBytes: await fileSize(play480Path),
    width: RENDITION_SPEC.play480.width,
    height: RENDITION_SPEC.play480.height,
  });

  const previewPath = join(workDir, "preview.mp4");
  await transcode(inputPath, previewPath, {
    width: RENDITION_SPEC.preview.width,
    height: RENDITION_SPEC.preview.height,
    crf: RENDITION_SPEC.preview.crf,
    audio: false,
    maxSeconds: RENDITION_SPEC.preview.maxSeconds,
    maxBytes: RENDITION_SPEC.preview.maxBytes,
  });
  renditions.push({
    kind: "preview",
    key: keyFor(opts.videoId, "preview.mp4"),
    filePath: previewPath,
    contentType: "video/mp4",
    sizeBytes: await fileSize(previewPath),
    width: RENDITION_SPEC.preview.width,
    height: RENDITION_SPEC.preview.height,
  });

  const framePath = join(workDir, "poster_frame.png");
  await extractFrame(inputPath, framePath, opts.posterTimeMs);
  renditions.push(...(await makePosters(framePath, workDir, opts.videoId)));

  renditions.push(await makeDownload(play720Path, workDir, opts.videoId, opts.width));

  return { renditions, warnings: [], durationMs: 0, width: opts.width, height: opts.height };
}

/** Regenerate just the posters at a chosen timestamp (media.poster job). */
export async function producePosters(
  inputPath: string,
  workDir: string,
  videoId: string,
  posterTimeMs: number,
): Promise<ProducedRendition[]> {
  await ensureDir(workDir);
  const framePath = join(workDir, "poster_frame.png");
  await extractFrame(inputPath, framePath, posterTimeMs);
  return makePosters(framePath, workDir, videoId);
}

/** Upload every produced rendition through the storage seam. */
export async function uploadRenditions(renditions: ProducedRendition[]): Promise<void> {
  for (const rendition of renditions) {
    await putObjectFromFile(rendition.key, rendition.filePath, rendition.contentType);
  }
}


