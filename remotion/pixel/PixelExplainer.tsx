import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useEffect, useState } from "react";

/* ------------------------------------------------------------------ *
 * 30s pixel explainer, designed at 360x640 and upscaled 3x with
 * nearest-neighbour to 1080x1920. Every sprite comes from the supplied
 * mascot sheet; the rig only moves/scales those exact images.
 * ------------------------------------------------------------------ */

const W = 360;
const FPS = 30;

const C = {
  bg: "#141210",
  ink: "#0A0806",
  cream: "#F4EFE6",
  terracotta: "#C97B5A",
  gold: "#FFD166",
  green: "#6E9A6A",
  dim: "#6B5A4A",
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const hop = (t: number, start: number, dur: number, height: number) => {
  const p = (t - start) / dur;
  if (p < 0 || p > 1) return 0;
  return -height * Math.sin(Math.PI * p);
};
const landSquash = (t: number, at: number, dur = 0.14) => {
  const p = (t - at) / dur;
  if (p < 0 || p > 1) return { sx: 1, sy: 1 };
  const k = Math.sin(Math.PI * p) * 0.16;
  return { sx: 1 + k, sy: 1 - k };
};

let fontLoaded = false;
function usePixelFont() {
  const [handle] = useState(() => delayRender("pixel-font"));
  useEffect(() => {
    if (fontLoaded) {
      continueRender(handle);
      return;
    }
    const face = new FontFace(
      "PressStart",
      `url(${staticFile("assets/PressStart2P-Regular.ttf")})`,
    );
    face
      .load()
      .then((f) => {
        document.fonts.add(f);
        fontLoaded = true;
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
  }, [handle]);
}

function PixelText({
  text,
  x = W / 2,
  y = 40,
  size = 12,
  color = C.cream,
  opacity = 1,
  rotate = 0,
  scale = 1,
  align = "center",
  nowrap = false,
  plain = false,
}: {
  text: string;
  x?: number;
  y?: number;
  size?: number;
  color?: string;
  opacity?: number;
  rotate?: number;
  scale?: number;
  align?: "center" | "left";
  nowrap?: boolean;
  plain?: boolean;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(${align === "center" ? "-50%" : "0"}, -50%) rotate(${rotate}deg) scale(${scale})`,
        transformOrigin: "center",
        fontFamily: "PressStart",
        fontSize: size,
        lineHeight: 1.55,
        color,
        textAlign: align,
        whiteSpace: nowrap ? "nowrap" : "pre-line",
        opacity,
        WebkitTextStroke: plain ? undefined : `1px ${C.ink}`,
        textShadow: plain ? "none" : `2px 2px 0 ${C.ink}`,
      }}
    >
      {text}
    </div>
  );
}

function Mascot({
  t,
  pose,
  x,
  y,
  scale = 1,
  sx = 1,
  sy = 1,
  rot = 0,
  opacity = 1,
  flip = false,
}: {
  t: number;
  pose: string;
  x: number;
  y: number;
  scale?: number;
  sx?: number;
  sy?: number;
  rot?: number;
  opacity?: number;
  flip?: boolean;
}) {
  // gentle idle bounce so he is never completely still
  const idle = -Math.abs(Math.sin(t * Math.PI * 2.1)) * 2.2;
  return (
    <Img
      src={staticFile(`pixel/poses/${pose}.png`)}
      style={{
        position: "absolute",
        left: x,
        top: y + idle,
        height: 112 * scale,
        width: "auto",
        transform: `translate(-50%, -50%) scale(${flip ? -sx : sx}, ${sy}) rotate(${rot}deg)`,
        transformOrigin: "center",
        opacity,
        imageRendering: "pixelated",
      }}
    />
  );
}

function RoomBefore({ dim = 0 }: { dim?: number }) {
  return (
    <svg
      viewBox="0 0 360 640"
      width="100%"
      height="100%"
      shapeRendering="crispEdges"
      style={{ position: "absolute", inset: 0 }}
    >
      <rect width="360" height="430" fill="#D8C7A8" />
      <rect y="430" width="360" height="210" fill="#B79A72" />
      <rect y="424" width="360" height="6" fill="#A98E6C" />
      <rect x="40" y="70" width="120" height="170" fill="#7E93A3" />
      <rect
        x="40"
        y="70"
        width="120"
        height="170"
        fill="none"
        stroke="#6B5A46"
        strokeWidth="4"
      />
      <rect x="98" y="70" width="4" height="170" fill="#6B5A46" />
      <rect x="40" y="150" width="120" height="4" fill="#6B5A46" />
      <rect x="246" y="356" width="64" height="56" fill="#C2A47E" />
      <rect x="246" y="376" width="64" height="4" fill="#A98E6C" />
      <rect x="274" y="356" width="4" height="56" fill="#A98E6C" />
      <rect
        x="120"
        y="470"
        width="120"
        height="2"
        fill="#A98E6C"
        opacity="0.45"
      />
      <rect
        x="60"
        y="520"
        width="240"
        height="2"
        fill="#A98E6C"
        opacity="0.3"
      />
      {dim > 0 ? (
        <rect width="360" height="640" fill="#0A0806" opacity={dim} />
      ) : null}
    </svg>
  );
}

function RoomAfter() {
  return (
    <svg
      viewBox="0 0 360 640"
      width="100%"
      height="100%"
      shapeRendering="crispEdges"
      style={{ position: "absolute", inset: 0 }}
    >
      <rect width="360" height="430" fill="#E2B98F" />
      <rect y="430" width="360" height="210" fill="#9C6644" />
      <rect y="424" width="360" height="6" fill="#8C5A3A" />
      <rect x="40" y="70" width="120" height="170" fill="#FFD08A" />
      <rect
        x="40"
        y="70"
        width="120"
        height="170"
        fill="none"
        stroke="#8A5A3C"
        strokeWidth="4"
      />
      <rect x="98" y="70" width="4" height="170" fill="#8A5A3C" />
      <rect x="40" y="150" width="120" height="4" fill="#8A5A3C" />
      <rect
        x="26"
        y="66"
        width="18"
        height="180"
        fill="#F6E7D6"
        opacity="0.8"
      />
      <rect
        x="156"
        y="66"
        width="18"
        height="180"
        fill="#F6E7D6"
        opacity="0.8"
      />
      <rect x="250" y="120" width="50" height="40" fill="#8A5A3C" />
      <rect x="256" y="126" width="38" height="28" fill="#C98E6B" />
      <rect x="258" y="180" width="36" height="28" fill="#8A5A3C" />
      <rect x="263" y="185" width="26" height="18" fill="#7C9A72" />
      {/* sofa */}
      <rect x="62" y="352" width="236" height="52" fill="#9E4E32" />
      <rect x="50" y="396" width="260" height="62" fill="#BC613C" />
      <rect x="50" y="352" width="260" height="46" fill="#9E4E32" />
      <rect x="42" y="374" width="30" height="76" fill="#9E4E32" />
      <rect x="288" y="374" width="30" height="76" fill="#9E4E32" />
      <rect x="76" y="360" width="98" height="38" fill="#D98E6B" />
      <rect x="182" y="360" width="98" height="38" fill="#D98E6B" />
      <rect x="70" y="458" width="10" height="16" fill="#6E4429" />
      <rect x="280" y="458" width="10" height="16" fill="#6E4429" />
      <rect
        x="214"
        y="402"
        width="42"
        height="34"
        fill="#FFD166"
        opacity="0.75"
      />
      {/* rug */}
      <ellipse cx="180" cy="540" rx="150" ry="36" fill="#C98E6B" />
      <ellipse
        cx="180"
        cy="540"
        rx="118"
        ry="26"
        fill="none"
        stroke="#C08E70"
        strokeWidth="3"
      />
      {/* plant */}
      <rect x="298" y="398" width="30" height="34" fill="#8A5A3C" />
      <rect x="298" y="398" width="30" height="6" fill="#6E4429" />
      <rect x="310" y="360" width="4" height="40" fill="#3B5F43" />
      <rect x="300" y="340" width="24" height="12" fill="#4F7A57" />
      <rect x="306" y="324" width="14" height="10" fill="#4F7A57" />
      <rect x="292" y="350" width="14" height="8" fill="#4F7A57" />
      {/* lamp */}
      <rect x="27" y="330" width="4" height="106" fill="#6E4429" />
      <rect x="14" y="312" width="30" height="20" fill="#F2C27B" />
      <ellipse cx="29" cy="336" rx="34" ry="30" fill="#FFD08A" opacity="0.3" />
      <rect x="16" y="436" width="36" height="4" fill="#6E4429" />
      {/* warm wash */}
      <rect width="360" height="640" fill="#FFB86B" opacity="0.06" />
    </svg>
  );
}

function Room({
  after = false,
  wipe = 1,
  dim = 0,
}: {
  after?: boolean;
  wipe?: number;
  dim?: number;
}) {
  return (
    <AbsoluteFill>
      <RoomBefore dim={dim} />
      {after ? (
        <AbsoluteFill style={{ clipPath: `inset(0 ${100 - wipe * 100}% 0 0)` }}>
          <RoomAfter />
        </AbsoluteFill>
      ) : null}
      {after && wipe < 1 ? (
        <div
          style={{
            position: "absolute",
            left: `${wipe * 100}%`,
            top: 0,
            bottom: 0,
            width: 2,
            backgroundColor: C.gold,
            boxShadow: `0 0 12px ${C.gold}`,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
}

function SparkBurst({
  t,
  x,
  y,
  at,
  color = C.gold,
}: {
  t: number;
  x: number;
  y: number;
  at: number;
  color?: string;
}) {
  const p = (t - at) / 0.28;
  if (p < 0 || p > 1) return null;
  const d = Math.sin(Math.PI * p) * 16;
  const dirs = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, -1.4],
    [0, 1.4],
  ];
  return (
    <>
      {dirs.map(([dx, dy], i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x + dx * d - 2,
            top: y + dy * d - 2,
            width: 4,
            height: 4,
            backgroundColor: color,
            opacity: 1 - p,
          }}
        />
      ))}
    </>
  );
}

function Sfx({
  at,
  src,
  volume = 0.35,
}: {
  at: number;
  src: string;
  volume?: number;
}) {
  return (
    <Sequence from={Math.round(at * FPS)} durationInFrames={36} layout="none">
      <Audio src={staticFile(`pixel/${src}.wav`)} volume={volume} />
    </Sequence>
  );
}

function Chip({
  x,
  y,
  w,
  h,
  text,
  at,
  t,
  selected = false,
  size = 7,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  at: number;
  t: number;
  selected?: boolean;
  size?: number;
}) {
  const p = clamp01((t - at) / 0.12);
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        transform: `scale(${0.7 + 0.3 * p})`,
        transformOrigin: "center",
        backgroundColor: selected ? C.gold : "#2A1E18",
        border: `2px solid ${selected ? C.cream : "#6B4A3A"}`,
        opacity: p,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <span
        style={{
          fontFamily: "PressStart",
          fontSize: size,
          color: selected ? C.ink : C.cream,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </span>
    </div>
  );
}

function Block({
  x,
  y,
  w,
  h,
  text,
  at,
  t,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  at: number;
  t: number;
}) {
  const p = clamp01((t - at) / 0.16);
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        transform: `translateY(${(1 - p) * -28}px)`,
        opacity: p,
        backgroundColor: "#2A1E18",
        border: `2px solid ${C.terracotta}`,
        boxShadow: `0 0 10px rgba(255,209,102,0.25)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <span
        style={{
          fontFamily: "PressStart",
          fontSize: 7,
          color: C.cream,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </span>
    </div>
  );
}

function Terminal({ t }: { t: number }) {
  const lines = [
    { at: 25.8, text: "git clone" },
    { at: 26.4, text: "bun install" },
    { at: 27.0, text: "add Replicate token" },
    { at: 27.6, text: "bun dev" },
  ];
  return (
    <div
      style={{
        position: "absolute",
        left: 55,
        top: 190,
        width: 250,
        height: 116,
        backgroundColor: "#0E0C0A",
        border: `2px solid ${C.dim}`,
        boxShadow: `0 0 0 2px ${C.ink}, 0 12px 30px rgba(0,0,0,0.5)`,
      }}
    >
      <div
        style={{
          height: 20,
          borderBottom: `2px solid ${C.dim}`,
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "0 6px",
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              width: 5,
              height: 5,
              backgroundColor: i === 0 ? C.terracotta : C.dim,
            }}
          />
        ))}
        <span
          style={{
            fontFamily: "PressStart",
            fontSize: 5,
            color: C.dim,
            marginLeft: 6,
          }}
        >
          interior-designer-ai
        </span>
      </div>
      <div style={{ padding: "8px 10px" }}>
        {lines.map((line, i) => {
          const p = clamp01((t - line.at) / 0.35);
          if (p <= 0) return null;
          const text = line.text.slice(0, Math.floor(line.text.length * p));
          return (
            <div
              key={i}
              style={{
                fontFamily: "PressStart",
                fontSize: 7,
                lineHeight: 1.8,
                color: C.cream,
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ color: C.gold }}>&gt; </span>
              {text}
              {i === lines.length - 1 && p < 1 ? (
                <span style={{ color: C.gold }}>_</span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Confetti({ t, from }: { t: number; from: number }) {
  const p = clamp01((t - from) / 2.2);
  if (p <= 0) return null;
  const colors = [C.gold, C.terracotta, C.cream, C.green];
  return (
    <>
      {Array.from({ length: 26 }, (_, i) => {
        const x = 20 + ((i * 53) % 320);
        const delay = (i % 7) * 0.06;
        const y = -10 + (((t - from - delay) * 90 + (i % 5) * 20) % 420);
        const size = 3 + (i % 3) * 2;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              backgroundColor: colors[i % colors.length],
              opacity: 0.9,
            }}
          />
        );
      })}
    </>
  );
}

export const PixelExplainer = () => {
  usePixelFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  /* ---------------- scene 1: hook ---------------- */
  const zap = t >= 0.62 && t < 0.92;
  const wake = t < 0.72 ? "sleep" : t < 1.05 ? "shocked" : "jump";
  const giant = t >= 1.05 && t < 2.3;
  const giantP = giant ? (t - 1.05) / 1.25 : 0;
  const mascot1Y = giant
    ? 500 - 130 * Math.sin(Math.PI * giantP)
    : 500 - Math.abs(Math.sin((t - 2.3) * Math.PI * 2)) * 6;
  const mascot1Scale = giant ? 1 + 1.1 * Math.sin(Math.PI * giantP) : 1;
  const squat = landSquash(t, 1.05) || { sx: 1, sy: 1 };

  /* ---------------- scene 2: upload ---------------- */
  const s2 = t >= 4.5 && t < 8.5;
  const hop1 = hop(t, 5.0, 0.5, 34);
  const hop2 = hop(t, 5.7, 0.5, 40);
  const hop3 = hop(t, 6.3, 0.45, 46);
  const mascot2X =
    t < 5.0
      ? 100
      : t < 5.5
        ? 100 + (t - 5.0) * 260
        : t < 6.2
          ? 230 - (t - 5.7) * 190
          : 160;
  const mascot2Y = 470 + hop1 + hop2 + hop3;
  const photoDrop = clamp01((t - 6.45) / 0.4);

  /* ---------------- scene 3: pick ---------------- */
  const chips = ["Modern", "Vintage", "Minimalist", "Professional"];
  const roomChips = ["Living Room", "Bedroom", "Office", "Bathroom", "Dining"];
  const chipStart = [8.8, 9.4, 10.0, 10.6];
  const chipY = [260, 284, 308, 332];
  const mascot3X = 180;
  const mascot3Y = 430 - Math.abs(Math.sin(((t - 8.5) * Math.PI) / 0.45)) * 16;
  const smashP = clamp01((t - 12.8) / 0.4);
  const mascot3SmashY = 300 - 36 * Math.sin(Math.PI * smashP);

  /* ---------------- scene 4: reveal ---------------- */
  const s4 = t >= 14 && t < 19;
  const wipe = clamp01((t - 16.4) / 1.2);
  const spin = t >= 14.2 && t < 15.6 ? ((t - 14.2) / 1.4) * 720 : 0;
  const dizzy = t >= 15.5 && t < 16.4;
  const cheer4 = t >= 17.5;

  /* ---------------- scene 5: stack ---------------- */
  const s5 = t >= 19 && t < 25.5;
  const blocks = [
    { text: "Next.js 16", at: 19.4 },
    { text: "React 19", at: 20.0 },
    { text: "Tailwind 4", at: 20.6 },
    { text: "shadcn/ui", at: 21.2 },
    { text: "Replicate AI", at: 21.8 },
  ];
  const blockBaseY = 500;
  const hop5 = hop(
    t,
    19.4 + blocks.filter((b) => t >= b.at).length * 0.6 - 0.6,
    0.4,
    24,
  );

  /* ---------------- scene 6: CTA ---------------- */
  const s6 = t >= 25.5;
  const starP = clamp01((t - 26.2) / 1.6);
  const stars = Math.floor(235 * starP);
  const endCard = t >= 28.5;
  const bigHop =
    hop(t, 26.0, 0.6, 54) + hop(t, 26.9, 0.6, 60) + hop(t, 27.8, 0.6, 66);

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, overflow: "hidden" }}>
      <Audio
        src={staticFile("pixel/music.wav")}
        volume={(f) => {
          const time = f / fps;
          return time < 14 ? 0.34 : 0.44;
        }}
      />

      {/* VO */}
      <Sequence from={Math.round(0.2 * FPS)} layout="none">
        <Audio src={staticFile("pixel/vo-1.mp3")} />
      </Sequence>
      <Sequence from={Math.round(4.8 * FPS)} layout="none">
        <Audio src={staticFile("pixel/vo-2.mp3")} />
      </Sequence>
      <Sequence from={Math.round(8.6 * FPS)} layout="none">
        <Audio src={staticFile("pixel/vo-3.mp3")} />
      </Sequence>
      <Sequence from={Math.round(14.1 * FPS)} layout="none">
        <Audio src={staticFile("pixel/vo-4.mp3")} />
      </Sequence>
      <Sequence from={Math.round(19.2 * FPS)} layout="none">
        <Audio src={staticFile("pixel/vo-5.mp3")} />
      </Sequence>
      <Sequence from={Math.round(26.0 * FPS)} layout="none">
        <Audio src={staticFile("pixel/vo-6.mp3")} />
      </Sequence>

      {/* SFX */}
      {[
        0.72, 1.05, 2.35, 3.2, 5.0, 5.7, 6.35, 8.8, 9.4, 10.0, 10.6, 12.8, 17.5,
        19.4, 20.0, 20.6, 21.2, 21.8, 24.1, 26.0, 26.9, 27.8,
      ].map((at, i) => (
        <Sfx key={`b${i}`} at={at} src="boing" volume={0.32} />
      ))}
      {[6.45, 8.8, 9.4, 10.0, 10.6, 12.9, 26.8, 28.6].map((at, i) => (
        <Sfx key={`d${i}`} at={at} src="ding" volume={0.35} />
      ))}
      {[4.5, 8.5, 14.0, 16.4, 19.0, 25.5].map((at, i) => (
        <Sfx key={`w${i}`} at={at} src="whoosh" volume={0.3} />
      ))}

      {/* ---------------- 0–4.5 HOOK ---------------- */}
      {t < 4.5 && (
        <AbsoluteFill>
          <Room after={false} />
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(180deg, rgba(10,8,6,0.35), rgba(10,8,6,0.05) 40%)",
            }}
          />
          <Mascot
            t={t}
            pose={wake}
            x={180}
            y={mascot1Y}
            scale={mascot1Scale}
            sx={squat.sx}
            sy={squat.sy}
          />
          {zap && (
            <>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundColor: "#FFF6D8",
                  opacity: 0.35,
                }}
              />
              <svg
                width="46"
                height="64"
                viewBox="0 0 46 64"
                style={{ position: "absolute", left: 158, top: 300 }}
              >
                <path
                  d="M26 0 L8 34 L20 34 L14 64 L40 24 L26 24 Z"
                  fill={C.gold}
                  stroke={C.ink}
                  strokeWidth="2"
                />
              </svg>
              <PixelText
                text="ZAP!"
                x={180}
                y={280}
                size={16}
                color={C.gold}
                rotate={-6}
              />
            </>
          )}
          <PixelText
            text={"UGLY ROOM?\nFIXED IN\nSECONDS"}
            x={180}
            y={86}
            size={16}
            color={C.cream}
            scale={1.25 - 0.25 * clamp01((t - 1.2) / 0.16)}
            opacity={t >= 1.2 ? 1 : 0}
          />
          <SparkBurst t={t} x={180} y={mascot1Y} at={1.05} />
          <SparkBurst t={t} x={180} y={mascot1Y} at={2.35} />
        </AbsoluteFill>
      )}

      {/* ---------------- 4.5–8.5 UPLOAD ---------------- */}
      {s2 && (
        <AbsoluteFill>
          <Room after={false} dim={0.12} />
          <div
            style={{
              position: "absolute",
              left: 105,
              top: 300,
              width: 150,
              height: 88,
              border: `3px dashed ${C.gold}`,
              backgroundColor: "rgba(20,18,16,0.55)",
              boxShadow: `0 0 22px rgba(255,209,102,${0.2 + 0.2 * Math.sin(t * 6)})`,
            }}
          />
          <PixelText text="UPLOAD" x={180} y={330} size={10} color={C.gold} />
          <PixelText
            text={"1. UPLOAD\nYOUR ROOM"}
            x={180}
            y={76}
            size={13}
            color={C.cream}
          />
          <Mascot
            t={t}
            pose={t < 5.2 ? "idle" : "jump"}
            x={mascot2X}
            y={mascot2Y}
            scale={0.92}
          />
          {/* photo: rides in his arms, then drops into the upload box */}
          <div
            style={{
              position: "absolute",
              left: photoDrop > 0 ? 180 : mascot2X,
              top: photoDrop > 0 ? 496 - photoDrop * 152 : mascot2Y + 26,
              width: 76,
              height: 52,
              transform: "translate(-50%,-50%)",
              backgroundColor: "#F4EFE6",
              border: `3px solid ${C.cream}`,
              opacity: 1 - photoDrop * 0.9,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 3,
                backgroundColor: "#D8C7A8",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 7,
                  top: 7,
                  width: 24,
                  height: 22,
                  backgroundColor: "#7E93A3",
                  border: `2px solid ${C.dim}`,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 40,
                  top: 26,
                  width: 22,
                  height: 14,
                  backgroundColor: "#C2A47E",
                }}
              />
            </div>
          </div>
          <SparkBurst t={t} x={mascot2X} y={mascot2Y + 40} at={5.5} />
          <SparkBurst t={t} x={mascot2X} y={mascot2Y + 40} at={6.2} />
          <SparkBurst t={t} x={180} y={270} at={6.45} color={C.gold} />
        </AbsoluteFill>
      )}

      {/* ---------------- 8.5–14 PICK ---------------- */}
      {t >= 8.5 && t < 14 && (
        <AbsoluteFill>
          <Room after={false} dim={0.28} />
          <PixelText
            text={"2. PICK STYLE\n+ ROOM"}
            x={180}
            y={76}
            size={12}
            color={C.cream}
          />
          {chips.map((c, i) => (
            <Chip
              key={c}
              x={14}
              y={chipY[i]}
              w={120}
              h={20}
              text={c}
              at={chipStart[i]}
              t={t}
              selected={t >= 12.9 && i === 0}
            />
          ))}
          {/* room chips flicking past */}
          {roomChips.map((r, i) => {
            const p = t - 11.0 - i * 0.28;
            if (p < 0 || p > 2.2) return null;
            return (
              <div
                key={r}
                style={{
                  position: "absolute",
                  left: 242,
                  top: 260 + ((p * 130) % 210),
                  width: 104,
                  height: 16,
                  backgroundColor: "#2A1E18",
                  border: `2px solid ${C.dim}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: 1 - Math.max(0, p - 1.5) / 0.7,
                }}
              >
                <span
                  style={{
                    fontFamily: "PressStart",
                    fontSize: 5,
                    color: C.cream,
                    whiteSpace: "nowrap",
                  }}
                >
                  {r}
                </span>
              </div>
            );
          })}
          <Mascot
            t={t}
            pose={t >= 13.1 ? "cheer" : t >= 12.8 ? "jump" : "idle"}
            x={t >= 13.1 ? 180 : t >= 12.8 ? 80 : mascot3X}
            y={t >= 13.1 ? 430 : t >= 12.8 ? mascot3SmashY : mascot3Y}
            scale={0.9}
            sx={1 + 0.18 * Math.sin(Math.PI * clamp01((t - 12.8) / 0.5))}
            sy={1 - 0.12 * Math.sin(Math.PI * clamp01((t - 12.8) / 0.5))}
          />
          {t >= 12.8 && (
            <SparkBurst t={t} x={80} y={300} at={12.8} color={C.gold} />
          )}
          {t >= 12.9 && (
            <div
              style={{
                position: "absolute",
                left: 14,
                top: chipY[0],
                width: 120,
                height: 20,
                backgroundColor: "#FFF6D8",
                opacity: 0.35 * (1 - clamp01((t - 12.9) / 0.3)),
              }}
            />
          )}
        </AbsoluteFill>
      )}

      {/* ---------------- 14–19 REVEAL ---------------- */}
      {s4 && (
        <AbsoluteFill>
          <Room after={true} wipe={wipe} dim={0.12} />
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 52%, rgba(255,209,102,0.12), transparent 60%)",
            }}
          />
          <PixelText
            text={"3. GET YOUR\nREDESIGN"}
            x={180}
            y={76}
            size={14}
            color={C.cream}
          />
          {/* loading ring */}
          {t < 16.2 && (
            <div
              style={{
                position: "absolute",
                left: 180,
                top: 330,
                width: 70,
                height: 70,
                transform: "translate(-50%,-50%)",
              }}
            >
              {Array.from({ length: 8 }, (_, i) => {
                const a = (i / 8) * Math.PI * 2 + t * 4;
                return (
                  <div
                    key={i}
                    style={{
                      position: "absolute",
                      left: 32 + Math.cos(a) * 26,
                      top: 32 + Math.sin(a) * 26,
                      width: 6,
                      height: 6,
                      backgroundColor: i % 2 ? C.gold : C.terracotta,
                    }}
                  />
                );
              })}
            </div>
          )}
          <Mascot
            t={t}
            pose={dizzy ? "dizzy" : cheer4 ? "cheer" : "idle"}
            x={180}
            y={t >= 16.4 ? 470 : 350}
            scale={cheer4 ? 1.05 : 0.95}
            rot={spin}
          />
          {dizzy && (
            <>
              {[0, 1, 2].map((i) => {
                const a = t * 3 + i * 2.1;
                return (
                  <div
                    key={i}
                    style={{
                      position: "absolute",
                      left: 180 + Math.cos(a) * 42,
                      top: 305 + Math.sin(a) * 14,
                      width: 5,
                      height: 5,
                      backgroundColor: C.gold,
                    }}
                  />
                );
              })}
            </>
          )}
          <Confetti t={t} from={17.6} />
          {t >= 17.6 && (
            <SparkBurst t={t} x={180} y={520} at={17.6} color={C.gold} />
          )}
        </AbsoluteFill>
      )}

      {/* ---------------- 19–25.5 STACK ---------------- */}
      {s5 && (
        <AbsoluteFill>
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 60%, rgba(201,123,90,0.22), #141210 62%)",
            }}
          />
          {blocks.map((b, i) => (
            <Block
              key={b.text}
              x={120}
              y={blockBaseY - i * 22}
              w={120}
              h={20}
              text={b.text}
              at={b.at}
              t={t}
            />
          ))}
          {t >= 22.4 &&
            blocks.map((b, i) => (
              <div
                key={`g${i}`}
                style={{
                  position: "absolute",
                  left: 120,
                  top: blockBaseY - i * 22,
                  width: 120,
                  height: 20,
                  border: `2px solid ${C.gold}`,
                  boxShadow: `0 0 14px rgba(255,209,102,${0.3 + 0.2 * Math.sin(t * 8)})`,
                  opacity: t >= 22.4 && t < 23.2 ? 1 : 0.25,
                }}
              />
            ))}
          <Mascot
            t={t}
            pose={t >= 22.3 ? "cheer" : "jump"}
            x={180}
            y={
              t >= 22.3
                ? 352
                : Math.max(
                    300,
                    blockBaseY -
                      52 -
                      blocks.filter((b) => t >= b.at).length * 22,
                  ) + hop5
            }
            scale={0.8}
          />
          {t >= 22.3 && (
            <SparkBurst t={t} x={180} y={350} at={22.3} color={C.gold} />
          )}
          {t >= 24.2 && (
            <PixelText
              text={"MIT\nOPEN SOURCE"}
              x={180}
              y={240}
              size={16}
              color={C.gold}
              rotate={-5}
              scale={1.3 - 0.3 * clamp01((t - 24.2) / 0.18)}
            />
          )}
        </AbsoluteFill>
      )}

      {/* ---------------- 25.5–30 CTA ---------------- */}
      {s6 && (
        <AbsoluteFill>
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 60%, rgba(201,123,90,0.2), #141210 60%)",
            }}
          />
          <Terminal t={t} />
          <PixelText
            text={`★ ${String(stars).padStart(3, "0")}`}
            x={320}
            y={62}
            size={12}
            color={C.gold}
          />
          <Mascot
            t={t}
            pose={endCard ? "wave" : "cheer"}
            x={180}
            y={endCard ? 552 : 470 - bigHop}
            scale={endCard ? 1.0 : 0.95}
          />
          {!endCard && (
            <SparkBurst t={t} x={180} y={430} at={26.0} color={C.gold} />
          )}
          {!endCard && (
            <SparkBurst t={t} x={180} y={420} at={27.0} color={C.gold} />
          )}

          {endCard && (
            <AbsoluteFill style={{ backgroundColor: C.bg }}>
              <AbsoluteFill
                style={{
                  background:
                    "radial-gradient(circle at 50% 42%, rgba(201,123,90,0.14), transparent 60%)",
                }}
              />
              <PixelText
                text="github.com/siegblink/"
                x={180}
                y={382}
                size={9}
                color={C.cream}
                nowrap
                plain
              />
              <PixelText
                text="interior-designer-ai"
                x={180}
                y={408}
                size={11}
                color={C.cream}
                nowrap
                plain
              />
              <PixelText
                text="⭐ STAR IT"
                x={180}
                y={458}
                size={18}
                color={C.gold}
                rotate={-3}
              />
              <Mascot t={t} pose="wave" x={180} y={562} scale={1.05} />
              <SparkBurst t={t} x={180} y={540} at={29.1} color={C.gold} />
              <SparkBurst
                t={t}
                x={120}
                y={510}
                at={29.4}
                color={C.terracotta}
              />
            </AbsoluteFill>
          )}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
