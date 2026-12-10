import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { brand } from "@/config/brand";
import { COST_LABELS, DIFFICULTY_LABELS, type Cost, type Difficulty } from "@/lib/constants";

/**
 * Server-rendered Open Graph images (spec §3.4, §5, §9). Rendered with
 * next/og (Satori) and cached in the media bucket by the /api/og routes.
 * A text-first design keeps the cards robust: no remote poster fetch at
 * render time.
 */

const FONT_DIR = join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans");

let regularFont: Promise<Buffer> | null = null;
let boldFont: Promise<Buffer> | null = null;

function loadFonts(): Promise<[Buffer, Buffer]> {
  if (!regularFont) regularFont = readFile(join(FONT_DIR, "Geist-Regular.ttf"));
  if (!boldFont) boldFont = readFile(join(FONT_DIR, "Geist-Bold.ttf"));
  return Promise.all([regularFont, boldFont]);
}

export type OgFont = { name: string; data: Buffer; weight: 400 | 700; style: "normal" };

export async function ogImageFonts(): Promise<OgFont[]> {
  const [regular, bold] = await loadFonts();
  return [
    { name: "Geist", data: regular, weight: 400, style: "normal" },
    { name: "Geist", data: bold, weight: 700, style: "normal" },
  ];
}

const DARK = "#0C0A09";
const INK = "#FAFAF9";
const MUTED = "#A8A29E";
const ACCENT = "#6D5EF5";
const ACCENT_SOFT = "#8B80FF";
const CHIP = "#1F1B19";
const CHIP_TEXT = "#D6D3D1";

export type RepoOgProps = {
  title: string;
  fullName: string;
  tagline: string | null;
  difficulty: Difficulty | null;
  cost: Cost;
  stars: number;
  language: string | null;
};

export function RepoOgImage({
  title,
  fullName,
  tagline,
  difficulty,
  cost,
  stars,
  language,
}: RepoOgProps) {
  const meta: string[] = [
    difficulty ? DIFFICULTY_LABELS[difficulty] : "",
    COST_LABELS[cost],
    language ?? "",
    `${stars.toLocaleString("en-US")} stars`,
  ].filter(Boolean);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: DARK,
        color: INK,
        padding: "64px",
        fontFamily: "Geist",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <div
          style={{
            display: "flex",
            width: "44px",
            height: "44px",
            borderRadius: "12px",
            backgroundColor: ACCENT,
            color: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "24px",
            fontWeight: 700,
          }}
        >
          R
        </div>
        <div style={{ fontSize: "24px", fontWeight: 700, color: MUTED }}>{brand.name}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <div style={{ fontSize: "30px", color: ACCENT_SOFT }}>{fullName}</div>
        <div style={{ fontSize: "56px", lineHeight: 1.1, fontWeight: 700 }}>{title}</div>
        {tagline ? <div style={{ fontSize: "28px", color: MUTED }}>{tagline}</div> : null}
      </div>

      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
        {meta.map((item) => (
          <div
            key={item}
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: CHIP,
              color: CHIP_TEXT,
              fontSize: "22px",
            }}
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

export type CollectionOgProps = {
  title: string;
  description: string | null;
  count: number;
};

export function CollectionOgImage({ title, description, count }: CollectionOgProps) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: DARK,
        color: INK,
        padding: "64px",
        fontFamily: "Geist",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <div
          style={{
            display: "flex",
            width: "44px",
            height: "44px",
            borderRadius: "12px",
            backgroundColor: ACCENT,
            color: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "24px",
            fontWeight: 700,
          }}
        >
          R
        </div>
        <div style={{ fontSize: "24px", fontWeight: 700, color: MUTED }}>{brand.name}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <div style={{ fontSize: "56px", lineHeight: 1.1, fontWeight: 700 }}>{title}</div>
        {description ? <div style={{ fontSize: "28px", color: MUTED }}>{description}</div> : null}
      </div>

      <div
        style={{
          display: "flex",
          padding: "10px 20px",
          borderRadius: "999px",
          backgroundColor: CHIP,
          color: CHIP_TEXT,
          fontSize: "22px",
          alignSelf: "flex-start",
        }}
      >
        {count} tool{count === 1 ? "" : "s"}
      </div>
    </div>
  );
}

export async function renderRepoOgImage(props: RepoOgProps): Promise<ImageResponse> {
  return new ImageResponse(<RepoOgImage {...props} />, {
    width: 1200,
    height: 630,
    fonts: await ogImageFonts(),
  });
}

export async function renderCollectionOgImage(props: CollectionOgProps): Promise<ImageResponse> {
  return new ImageResponse(<CollectionOgImage {...props} />, {
    width: 1200,
    height: 630,
    fonts: await ogImageFonts(),
  });
}
