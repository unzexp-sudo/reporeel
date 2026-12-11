import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/** Palette sampled from the reference film. */
const C = {
  bg: "#0B0A09",
  orange: "#FF6B3D",
  yellow: "#FFC53D",
  green: "#4ADE80",
  blue: "#38BDF8",
  purple: "#A78BFA",
  pink: "#F472B6",
  white: "#FAFAF9",
  muted: "#A8A29E",
};

const FONT = '"PressStart", ui-monospace, monospace';

/** Load the pixel font once and hold rendering until it is ready. */
function usePixelFont() {
  const [handle] = useState(() => delayRender("Loading PressStart font"));
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      continueRender(handle);
    };
    try {
      const face = new FontFace("PressStart", `url(${staticFile("promo/fonts/PressStart2P-Regular.ttf")})`);
      face
        .load()
        .then((loaded) => {
          document.fonts.add(loaded);
          finish();
        })
        .catch(finish);
    } catch {
      finish();
    }
    return finish;
  }, [handle]);
}

/** Deterministic pseudo-random in [0,1) so renders stay reproducible. */
function rand(seed: number, i: number): number {
  const value = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const CONFETTI_COLORS = [C.orange, C.yellow, C.green, C.blue, C.purple, C.pink];

function Confetti({ count = 46, seed = 1, drift = 1 }: { count?: number; seed?: number; drift?: number }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {Array.from({ length: count }, (_, i) => {
        const x = rand(seed, i) * 1080;
        const startY = rand(seed + 1, i) * 1920;
        const speed = 1.2 + rand(seed + 2, i) * 2.6;
        const size = 10 + Math.floor(rand(seed + 3, i) * 14);
        const y = ((startY + frame * speed * drift) % 2000) - 40;
        const rotate = (frame * (30 + rand(seed + 4, i) * 120) + i * 40) % 360;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: Math.max(6, size * 0.45),
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              transform: `rotate(${rotate}deg)`,
              opacity: 0.85,
              borderRadius: 2,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
}

function Spark({ x, y, size, color, phase }: { x: number; y: number; size: number; color: string; phase: number }) {
  const frame = useCurrentFrame();
  const twinkle = 0.55 + 0.45 * Math.sin(frame * 0.25 + phase);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: size,
        height: size,
        background: color,
        opacity: twinkle,
        transform: `rotate(${45 + phase * 20}deg) scale(${0.7 + twinkle * 0.4})`,
        boxShadow: `0 0 ${size}px ${color}`,
      }}
    />
  );
}

function Title({
  children,
  size = 74,
  color = C.white,
  top,
  shadow = true,
  align = "center",
}: {
  children: React.ReactNode;
  size?: number;
  color?: string;
  top?: number;
  shadow?: boolean;
  align?: "center" | "left";
}) {
  return (
    <div
      style={{
        position: top === undefined ? "relative" : "absolute",
        top,
        left: align === "center" ? 60 : 80,
        right: align === "center" ? 60 : undefined,
        textAlign: align,
        fontFamily: FONT,
        fontSize: size,
        lineHeight: 1.42,
        color,
        letterSpacing: 1,
        textShadow: shadow ? "0 8px 0 rgba(0,0,0,0.55), 0 0 38px rgba(0,0,0,0.65)" : undefined,
      }}
    >
      {children}
    </div>
  );
}

function Chip({
  label,
  color,
  active,
  scale = 1,
  opacity = 1,
  size = 36,
}: {
  label: string;
  color: string;
  active?: boolean;
  scale?: number;
  opacity?: number;
  size?: number;
}) {
  return (
    <div
      style={{
        fontFamily: FONT,
        fontSize: size,
        lineHeight: 1,
        padding: "26px 38px",
        borderRadius: 16,
        border: `4px solid ${active ? color : "rgba(255,255,255,0.22)"}`,
        color: active ? C.white : "rgba(250,250,249,0.72)",
        background: active ? `${color}22` : "rgba(255,255,255,0.04)",
        boxShadow: active ? `0 0 34px ${color}77, inset 0 0 18px ${color}33` : "none",
        transform: `scale(${scale})`,
        opacity,
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </div>
  );
}

/** Hard cut with a two-frame punch so scene changes land like the reference. */
function Beat({ children }: { children: React.ReactNode }) {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 7], [1.04, 1], { extrapolateRight: "clamp" });
  const opacity = interpolate(frame, [0, 3], [0.75, 1], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ transform: `scale(${scale})`, opacity }}>{children}</AbsoluteFill>;
}

function Background({ glow = C.orange }: { glow?: string }) {
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(120% 70% at 50% 18%, ${glow}22 0%, rgba(11,10,9,0) 55%), ${C.bg}`,
      }}
    />
  );
}

function Mascot({
  anim,
  size,
  style,
}: {
  anim: "idle" | "wave" | "point" | "jump";
  size: number;
  style?: React.CSSProperties;
}) {
  const frame = useCurrentFrame();
  const total = anim === "idle" || anim === "wave" ? 60 : 45;
  const index = (Math.floor(frame) % total) + 1;
  return (
    <Img
      src={staticFile(`promo/mascot-${anim}/${String(index).padStart(4, "0")}.png`)}
      style={{
        width: size,
        height: size,
        imageRendering: "pixelated",
        filter: "drop-shadow(0 24px 28px rgba(0,0,0,0.55))",
        ...style,
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Beats                                                               */
/* ------------------------------------------------------------------ */

/** 0–3.6s: the room hook, cut like a hard-hitting ad opener. */
function Intro() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const zoom = interpolate(frame, [0, 108], [1, 1.08]);
  const firstIn = spring({ frame: frame - 4, fps, config: { damping: 12, stiffness: 180 } });
  const swap = frame >= 50;
  const secondIn = spring({ frame: frame - 52, fps, config: { damping: 11, stiffness: 220 } });
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Img
        src={staticFile(`promo/room/${String(Math.min(108, Math.max(1, frame + 1))).padStart(4, "0")}.png`)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          imageRendering: "pixelated",
          transform: `scale(${zoom})`,
        }}
      />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.78) 100%)" }} />
      <div style={{ position: "absolute", top: 210, left: 0, right: 0 }}>
        {!swap ? (
          <div style={{ transform: `scale(${0.86 + firstIn * 0.14})`, opacity: firstIn }}>
            <Title size={76}>TOO MANY</Title>
            <Title size={76} color={C.yellow}>
              AI TOOLS?
            </Title>
          </div>
        ) : (
          <div style={{ transform: `scale(${0.9 + secondIn * 0.1})`, opacity: secondIn }}>
            <Title size={64}>FIXED IN</Title>
            <Title size={64} color={C.orange}>
              60 SECONDS.
            </Title>
          </div>
        )}
      </div>
      <div style={{ position: "absolute", bottom: 150, left: 0, right: 0, textAlign: "center", fontFamily: FONT, fontSize: 24, color: "rgba(250,250,249,0.75)", letterSpacing: 2 }}>
        REPOREEL · SHORT VERTICAL EXPLAINERS
      </div>
    </AbsoluteFill>
  );
}

/** 3.6–7.2s: step 1, pick a tool. */
function StepOne() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tools = ["CHATGPT", "OLLAMA", "WHISPER", "COMFYUI", "N8N"];
  const active = Math.min(tools.length - 1, Math.floor(frame / 20));
  const titleIn = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  return (
    <AbsoluteFill>
      <Background />
      <Confetti count={54} seed={3} drift={1.3} />
      <div style={{ position: "absolute", top: 170, left: 0, right: 0, transform: `translateY(${(1 - titleIn) * -30}px)`, opacity: titleIn }}>
        <Title size={50} color={C.orange}>
          1. PICK A TOOL
        </Title>
      </div>
      <div style={{ position: "absolute", top: 400, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
        {tools.map((tool, i) => {
          const appear = spring({ frame: frame - i * 5, fps, config: { damping: 16, stiffness: 200 } });
          const isActive = i === active;
          return (
            <div key={tool} style={{ transform: `translateY(${(1 - appear) * 30}px)`, opacity: appear }}>
              <Chip
                label={tool}
                color={[C.orange, C.blue, C.purple, C.pink, C.green][i]}
                active={isActive}
                scale={isActive ? 1.08 : 0.96}
                opacity={isActive ? 1 : 0.55}
              />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", bottom: 60, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Mascot anim="idle" size={470} />
      </div>
    </AbsoluteFill>
  );
}

/** 7.2–10.8s: step 2, watch the reel. */
function StepTwo() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const titleIn = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const progress = interpolate(frame, [8, 104], [0, 1], { easing: Easing.inOut(Easing.quad), extrapolateRight: "clamp" });
  const secondsLeft = Math.ceil(60 * (1 - progress));
  return (
    <AbsoluteFill>
      <Background glow={C.blue} />
      <Confetti count={22} seed={7} drift={0.8} />
      <div style={{ position: "absolute", top: 150, left: 0, right: 0, opacity: titleIn, transform: `translateY(${(1 - titleIn) * -24}px)` }}>
        <Title size={44} color={C.blue}>
          2. WATCH THE REEL
        </Title>
      </div>
      <div
        style={{
          position: "absolute",
          top: 330,
          left: "50%",
          transform: "translateX(-50%)",
          width: 470,
          height: 830,
          borderRadius: 42,
          border: `6px solid rgba(255,255,255,0.16)`,
          background: "#14110F",
          boxShadow: `0 0 90px ${C.blue}33`,
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", inset: 0, display: "flex", justifyContent: "center", alignItems: "center", background: `radial-gradient(90% 60% at 50% 40%, ${C.orange}33, #0F0D0C 70%)` }}>
          <Mascot anim="point" size={520} />
        </div>
        <div style={{ position: "absolute", top: 20, left: 20, right: 20, display: "flex", justifyContent: "space-between", fontFamily: FONT, fontSize: 20, color: "rgba(250,250,249,0.8)" }}>
          <span>0:{String(secondsLeft).padStart(2, "0")}</span>
          <span>1 FREE</span>
        </div>
        <div style={{ position: "absolute", bottom: 92, left: 24, right: 24, fontFamily: FONT, fontSize: 22, color: C.white, lineHeight: 1.5 }}>
          WHISPER · 0:60
        </div>
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: 22 }}>
          <div style={{ height: 10, borderRadius: 6, background: "rgba(255,255,255,0.14)" }}>
            <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 6, background: C.blue, boxShadow: `0 0 16px ${C.blue}` }} />
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 70, left: 70, fontFamily: FONT, fontSize: 24, color: "rgba(250,250,249,0.65)", lineHeight: 1.7 }}>
        NO INSTALLS.
        <br />
        NO JARGON.
      </div>
    </AbsoluteFill>
  );
}

/** 10.8–14.4s: step 3, start using it. */
function StepThree() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const titleIn = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const slide = spring({ frame: frame - 20, fps, config: { damping: 18, stiffness: 120 } });
  return (
    <AbsoluteFill>
      <Background glow={C.green} />
      <div style={{ position: "absolute", top: 150, left: 0, right: 0, opacity: titleIn }}>
        <Title size={42} color={C.green}>
          3. START USING IT
        </Title>
      </div>
      <div style={{ position: "absolute", top: 340, left: 70, right: 70, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div
          style={{
            width: 380,
            height: 560,
            borderRadius: 24,
            border: "4px solid rgba(255,255,255,0.18)",
            background: "rgba(255,255,255,0.04)",
            padding: 26,
            transform: `translateX(${(1 - slide) * -80}px)`,
            opacity: 0.6 + slide * 0.4,
          }}
        >
          <div style={{ fontFamily: FONT, fontSize: 22, color: "rgba(250,250,249,0.55)", marginBottom: 22 }}>BEFORE</div>
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} style={{ height: 14, marginBottom: 14, width: `${70 + rand(11, i) * 30}%`, background: "rgba(255,255,255,0.18)" }} />
          ))}
          <div style={{ marginTop: 18, fontFamily: FONT, fontSize: 40, color: "#EF4444" }}>✕ 40 TABS</div>
        </div>
        <div style={{ fontFamily: FONT, fontSize: 54, color: C.white, opacity: slide, transform: `translateX(${(1 - slide) * -20}px)` }}>→</div>
        <div
          style={{
            width: 380,
            height: 560,
            borderRadius: 24,
            border: `4px solid ${C.green}`,
            background: `linear-gradient(160deg, ${C.green}22, rgba(0,0,0,0.2))`,
            boxShadow: `0 0 60px ${C.green}44`,
            padding: 26,
            transform: `translateX(${(1 - slide) * 80}px)`,
            opacity: slide,
          }}
        >
          <div style={{ fontFamily: FONT, fontSize: 22, color: C.green, marginBottom: 22 }}>AFTER</div>
          {["WATCH 60s", "PICK ONE", "RUN IT"].map((step, i) => (
            <div key={step} style={{ fontFamily: FONT, fontSize: 26, color: C.white, marginBottom: 22, display: "flex", gap: 14, alignItems: "center" }}>
              <span style={{ color: C.green }}>✓</span>
              {step}
            </div>
          ))}
          <div style={{ marginTop: 30, fontFamily: FONT, fontSize: 52, color: C.green }}>60s</div>
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 60, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Mascot anim="idle" size={360} />
      </div>
    </AbsoluteFill>
  );
}

/** 14.4–18s: the stack. */
function Stack() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const titleIn = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const stack = [
    { label: "NEXT.JS 16", color: C.white },
    { label: "REACT 19", color: C.blue },
    { label: "TAILWIND 4", color: C.purple },
    { label: "DRIZZLE", color: C.green },
    { label: "PG-BOSS", color: C.yellow },
    { label: "DEEPSEEK", color: C.orange },
  ];
  return (
    <AbsoluteFill>
      <Background glow={C.purple} />
      <Confetti count={26} seed={13} drift={1.1} />
      <div style={{ position: "absolute", top: 150, left: 0, right: 0, opacity: titleIn }}>
        <Title size={50} color={C.purple}>
          BUILT ON
        </Title>
      </div>
      <div style={{ position: "absolute", top: 330, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        {stack.map((item, i) => {
          const appear = spring({ frame: frame - i * 6, fps, config: { damping: 14, stiffness: 190 } });
          return (
            <div key={item.label} style={{ transform: `scale(${0.8 + appear * 0.2})`, opacity: appear, display: "flex", justifyContent: "center" }}>
              <Chip label={item.label} color={item.color} active={i === Math.floor(frame / 18) % stack.length} scale={0.95} size={38} />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", bottom: 40, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Mascot anim="wave" size={300} />
      </div>
    </AbsoluteFill>
  );
}

/** 18–22s: MIT stamp + the clone terminal. */
function OpenSource() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stamp = spring({ frame: frame - 4, fps, config: { damping: 9, stiffness: 150 } });
  const lines = ["git clone github.com/unzexp-sudo/reporeel", "npm install && npm run dev"];
  const typed = [
    lines[0].slice(0, Math.max(0, Math.min(lines[0].length, Math.floor((frame - 20) * 1.6)))),
    lines[1].slice(0, Math.max(0, Math.min(lines[1].length, Math.floor((frame - 60) * 1.6)))),
  ];
  return (
    <AbsoluteFill>
      <Background glow={C.yellow} />
      <Confetti count={30} seed={21} drift={0.9} />
      <div style={{ position: "absolute", top: 140, left: 0, right: 0 }}>
        <Title size={40} color={C.yellow}>
          FULLY OPEN SOURCE
        </Title>
      </div>
      <div
        style={{
          position: "absolute",
          top: 270,
          left: "50%",
          width: 440,
          height: 440,
          marginLeft: -220,
          borderRadius: "50%",
          border: `10px dashed ${C.yellow}`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          transform: `scale(${0.6 + stamp * 0.4}) rotate(${-12 + Math.sin(frame * 0.05) * 3}deg)`,
          opacity: stamp,
          boxShadow: `0 0 70px ${C.yellow}55`,
          background: "rgba(255,197,61,0.08)",
        }}
      >
        <div style={{ fontFamily: FONT, fontSize: 84, color: C.yellow }}>MIT</div>
        <div style={{ fontFamily: FONT, fontSize: 16, color: C.white, marginTop: 18, letterSpacing: 1 }}>OPEN SOURCE</div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 730,
          left: 70,
          right: 70,
          borderRadius: 20,
          border: "4px solid rgba(255,255,255,0.18)",
          background: "#100E0D",
          padding: 26,
          boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
        }}
      >
        <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          <div style={{ width: 16, height: 16, borderRadius: 8, background: "#EF4444" }} />
          <div style={{ width: 16, height: 16, borderRadius: 8, background: "#F59E0B" }} />
          <div style={{ width: 16, height: 16, borderRadius: 8, background: "#22C55E" }} />
        </div>
        {typed.map((line, i) => (
          <div key={i} style={{ fontFamily: FONT, fontSize: 18, color: i === 0 ? C.green : C.blue, marginBottom: 16, minHeight: 30 }}>
            <span style={{ color: C.muted }}>{i === 0 ? "$ " : "$ "}</span>
            {line}
            {i === 1 && frame % 30 < 15 ? <span style={{ color: C.white }}>▌</span> : null}
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", bottom: 40, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Mascot anim="idle" size={330} />
      </div>
      <div style={{ position: "absolute", bottom: 20, left: 0, right: 0, textAlign: "center", fontFamily: FONT, fontSize: 20, color: "rgba(250,250,249,0.6)" }}>
        MIT LICENSED · SELF HOSTABLE
      </div>
    </AbsoluteFill>
  );
}

/** 22–30s: CTA. */
function Cta() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const titleIn = spring({ frame, fps, config: { damping: 12, stiffness: 150 } });
  const pillIn = spring({ frame: frame - 24, fps, config: { damping: 14, stiffness: 140 } });
  const stars = Math.round(interpolate(frame, [30, 180], [0, 2400], { extrapolateRight: "clamp" }));
  const pulse = 1 + Math.sin(frame * 0.18) * 0.03;
  return (
    <AbsoluteFill>
      <Background glow={C.orange} />
      <Confetti count={44} seed={31} drift={1.4} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <Spark key={i} x={120 + ((i * 137) % 840)} y={200 + ((i * 251) % 900)} size={14 + (i % 3) * 8} color={CONFETTI_COLORS[i % CONFETTI_COLORS.length]} phase={i} />
      ))}
      <div style={{ position: "absolute", top: 230, left: 0, right: 0, transform: `scale(${0.9 + titleIn * 0.1})`, opacity: titleIn }}>
        <Title size={54}>ONE REEL.</Title>
        <Title size={54} color={C.orange}>
          ONE DECISION.
        </Title>
      </div>
      <div style={{ position: "absolute", top: 520, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Mascot anim={frame % 90 < 45 ? "jump" : "wave"} size={520} />
      </div>
      <div
        style={{
          position: "absolute",
          top: 1090,
          left: 90,
          right: 90,
          display: "flex",
          alignItems: "center",
          gap: 20,
          padding: "26px 28px",
          borderRadius: 18,
          border: "4px solid rgba(255,255,255,0.2)",
          background: "rgba(255,255,255,0.05)",
          transform: `translateY(${(1 - pillIn) * 40}px)`,
          opacity: pillIn,
        }}
      >
        <div style={{ width: 54, height: 54, borderRadius: 27, background: "rgba(255,255,255,0.12)", display: "grid", placeItems: "center", fontFamily: FONT, fontSize: 22 }}>
          GH
        </div>
        <div style={{ fontFamily: FONT, fontSize: 22, color: C.white, lineHeight: 1.5 }}>
          github.com/
          <br />
          unzexp-sudo/reporeel
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 1290,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          gap: 22,
          alignItems: "center",
          transform: `scale(${pulse})`,
        }}
      >
        <div style={{ fontFamily: FONT, fontSize: 62, color: C.yellow, textShadow: `0 0 30px ${C.yellow}` }}>★</div>
        <div style={{ fontFamily: FONT, fontSize: 44, color: C.white }}>STAR IT</div>
      </div>
      <div style={{ position: "absolute", bottom: 90, left: 0, right: 0, textAlign: "center", fontFamily: FONT, fontSize: 30, color: "rgba(250,250,249,0.7)" }}>
        {(stars / 1000).toFixed(1)}k ★ · reporeel.app
      </div>
    </AbsoluteFill>
  );
}

/* ------------------------------------------------------------------ */

export const RepoReelPromo: React.FC = () => {
  usePixelFont();
  const frame = useCurrentFrame();
  const volume = interpolate(frame, [0, 20, 860, 900], [0, 0.75, 0.75, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Audio src={staticFile("launch-music.mp3")} volume={volume} />
      <Sequence from={0} durationInFrames={108} name="Hook">
        <Beat>
          <Intro />
        </Beat>
      </Sequence>
      <Sequence from={108} durationInFrames={108} name="1 Pick">
        <Beat>
          <StepOne />
        </Beat>
      </Sequence>
      <Sequence from={216} durationInFrames={108} name="2 Watch">
        <Beat>
          <StepTwo />
        </Beat>
      </Sequence>
      <Sequence from={324} durationInFrames={108} name="3 Use">
        <Beat>
          <StepThree />
        </Beat>
      </Sequence>
      <Sequence from={432} durationInFrames={108} name="Stack">
        <Beat>
          <Stack />
        </Beat>
      </Sequence>
      <Sequence from={540} durationInFrames={120} name="Open source">
        <Beat>
          <OpenSource />
        </Beat>
      </Sequence>
      <Sequence from={660} durationInFrames={240} name="CTA">
        <Beat>
          <Cta />
        </Beat>
      </Sequence>
      <Img
        src={staticFile("promo/grain.png")}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.06, mixBlendMode: "overlay", pointerEvents: "none" }}
      />
    </AbsoluteFill>
  );
};
