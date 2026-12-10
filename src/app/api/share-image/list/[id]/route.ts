import { type NextRequest } from "next/server";
import { z } from "zod";
import sharp from "sharp";
import { withErrorHandling } from "@/server/api/errors";
import { notFound } from "@/server/api/errors";
import { getCurrentUser } from "@/server/auth/session";
import { getListForShareImage } from "@/server/services/lists";
import { getObjectBytes } from "@/server/media/storage";
import { SITE_LIMITS } from "@/lib/constants";
import { brand } from "@/config/brand";

export const dynamic = "force-dynamic";

const WIDTH = SITE_LIMITS.storyImageWidth; // 1080
const HEIGHT = SITE_LIMITS.storyImageHeight; // 1920

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTitle(title: string, max: number): string[] {
  const words = title.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= max || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
    if (lines.length >= 2) break;
  }
  if (current && lines.length < 2) lines.push(current);
  return lines.length > 0 ? lines : [title.slice(0, max)];
}

async function buildImage(title: string, posterKeys: string[]): Promise<Buffer> {
  const bg = { r: 12, g: 10, b: 9, alpha: 1 };
  const composite: { input: Buffer; left?: number; top?: number }[] = [];

  // 3 columns x 2 rows of 9:16 posters, each 360x640.
  const cellW = WIDTH / 3;
  const cellH = 640;
  const gridTop = 220;
  const count = Math.min(posterKeys.length, 6);

  for (let i = 0; i < count; i += 1) {
    const key = posterKeys[i]!;
    try {
      const bytes = await getObjectBytes(key);
      const resized = await sharp(bytes)
        .resize(cellW, cellH, { fit: "cover" })
        .png()
        .toBuffer();
      composite.push({
        input: resized,
        left: (i % 3) * cellW,
        top: gridTop + Math.floor(i / 3) * cellH,
      });
    } catch {
      // Skip a poster we cannot read; the layout still renders.
    }
  }

  const titleLines = wrapTitle(title, 22);
  const titleSvg = titleLines
    .map(
      (line, index) =>
        `<text x="540" y="${120 + index * 64}" text-anchor="middle" font-family="sans-serif" font-size="58" font-weight="bold" fill="#FAFAF9">${escapeXml(line)}</text>`,
    )
    .join("");

  const overlaySvg = Buffer.from(
    `<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">` +
      `<text x="540" y="80" text-anchor="middle" font-family="sans-serif" font-size="32" font-weight="600" fill="#8B80FF">YOUR AI STACK</text>` +
      titleSvg +
      `<text x="540" y="1840" text-anchor="middle" font-family="sans-serif" font-size="34" fill="#A8A29E">${escapeXml(brand.name)} · ${escapeXml(brand.domain)}</text>` +
      `</svg>`,
  );

  composite.push({ input: overlaySvg, left: 0, top: 0 });

  return sharp({
    create: { width: WIDTH, height: HEIGHT, channels: 4, background: bg },
  })
    .composite(composite)
    .png()
    .toBuffer();
}

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw notFound("List not found.");

    const viewer = await getCurrentUser();
    const data = await getListForShareImage(id, viewer?.id ?? null);
    if (!data) throw notFound("List not found.");

    const png = await buildImage(data.title, data.posters);

    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="your-ai-stack.png"`,
        "Cache-Control": "public, max-age=3600",
      },
    });
  },
);
