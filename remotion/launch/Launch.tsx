import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * Repo launch video for Interior Designer AI, built with the
 * repo-launch-video playbook: real app screenshot as one continuous stage,
 * facts only, 6 words per beat, no slides, Remotion frame-driven.
 */

const GROUND = "#141210";
const CREAM = "#F4EFE6";
const MUTED = "rgba(244,239,230,0.62)";
const ACCENT = "#C97B5A";
const BODY = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const MONO = '"SF Mono", "JetBrains Mono", Menlo, monospace';

const SRC_W = 3680;
const SRC_H = 2392;

type Focus = { t: number; x: number; y: number; s: number };

// Camera path over the real app screenshot (source-pixel focus points).
const KEYS: Focus[] = [
  { t: 0.0, x: 1200, y: 1500, s: 1.14 },
  { t: 5.1, x: 1200, y: 1250, s: 1.2 },
  { t: 5.4, x: 1000, y: 750, s: 1.7 },
  { t: 10.2, x: 1000, y: 750, s: 1.7 },
  { t: 10.5, x: 1100, y: 1050, s: 1.65 },
  { t: 13.9, x: 1100, y: 1050, s: 1.65 },
  { t: 14.1, x: 1050, y: 1400, s: 1.6 },
  { t: 20.4, x: 1050, y: 1400, s: 1.6 },
  { t: 20.7, x: 2080, y: 2050, s: 1.85 },
  { t: 24.8, x: 2080, y: 2050, s: 1.85 },
  { t: 25.1, x: 1150, y: 850, s: 1.18 },
  { t: 29.4, x: 1150, y: 850, s: 1.18 },
  { t: 29.6, x: 2080, y: 2050, s: 1.85 },
  { t: 33.0, x: 2080, y: 2050, s: 1.85 },
  { t: 36.0, x: 2080, y: 2050, s: 1.85 },
];

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function track(t: number): Focus {
  if (t <= KEYS[0].t) return KEYS[0];
  const last = KEYS[KEYS.length - 1];
  if (t >= last.t) return last;
  for (let i = 0; i < KEYS.length - 1; i += 1) {
    const a = KEYS[i];
    const b = KEYS[i + 1];
    if (t >= a.t && t <= b.t) {
      const p = smooth((t - a.t) / Math.max(0.0001, b.t - a.t));
      return {
        t,
        x: a.x + (b.x - a.x) * p,
        y: a.y + (b.y - a.y) * p,
        s: a.s + (b.s - a.s) * p,
      };
    }
  }
  return last;
}

function BigText({
  t,
  from,
  to,
  lines,
  size = 88,
  sub,
  accentLine = 1,
}: {
  t: number;
  from: number;
  to: number;
  lines: string[];
  size?: number;
  sub?: string;
  accentLine?: number;
}) {
  if (t < from || t >= to) return null;
  const enter = clamp01((t - from) / 0.16);
  const exit = clamp01((to - t) / 0.16);
  return (
    <div
      style={{
        position: "absolute",
        top: 118,
        left: 72,
        right: 72,
        opacity: Math.min(enter, exit),
        transform: `translateY(${(1 - enter) * 20}px)`,
      }}
    >
      {lines.map((line, i) => (
        <div
          key={line}
          style={{
            fontFamily: BODY,
            fontSize: size,
            fontWeight: 900,
            letterSpacing: -2.5,
            lineHeight: 0.96,
            color: i === accentLine ? ACCENT : CREAM,
            textTransform: "uppercase",
            textShadow: "0 6px 40px rgba(0,0,0,0.35)",
          }}
        >
          {line}
        </div>
      ))}
      {sub ? (
        <div
          style={{
            marginTop: 20,
            fontFamily: MONO,
            fontSize: 22,
            letterSpacing: 3,
            color: MUTED,
          }}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
}

function Terminal({ t }: { t: number }) {
  const show = t >= 29.4 && t <= 33.4;
  if (!show) return null;
  const enter = clamp01((t - 29.4) / 0.3);
  const exit = clamp01((33.4 - t) / 0.3);
  const opacity = Math.min(enter, exit);
  const lines = [
    {
      at: 29.7,
      dur: 1.0,
      text: "git clone git@github.com:siegblink/interior-designer-ai.git",
      prompt: "$",
    },
    { at: 30.8, dur: 0.4, text: "bun install", prompt: "$" },
    { at: 31.35, dur: 0.4, text: "bun dev", prompt: "$" },
    {
      at: 31.9,
      dur: 0.0,
      text: "➜  Local: https://interior-design.localhost",
      prompt: "",
    },
  ];
  const typed = lines.map((line) => {
    if (t < line.at) return "";
    if (line.dur <= 0) return line.text;
    const p = clamp01((t - line.at) / line.dur);
    return line.text.slice(0, Math.floor(line.text.length * p));
  });
  const caretVisible = Math.floor(t * 2) % 2 === 0;

  return (
    <div
      style={{
        position: "absolute",
        left: 40,
        right: 40,
        top: 640,
        opacity,
        transform: `translateY(${(1 - enter) * 24}px)`,
      }}
    >
      <div
        style={{
          background: "#0E0C0A",
          border: "1px solid rgba(244,239,230,0.14)",
          borderRadius: 18,
          boxShadow: "0 40px 120px rgba(0,0,0,0.6)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: 52,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 22px",
            borderBottom: "1px solid rgba(244,239,230,0.08)",
          }}
        >
          {["#6B6560", "#8A7F76", "#A9988A"].map((c) => (
            <div
              key={c}
              style={{ width: 12, height: 12, borderRadius: 6, background: c }}
            />
          ))}
          <div
            style={{
              marginLeft: 12,
              fontFamily: MONO,
              fontSize: 15,
              color: MUTED,
              letterSpacing: 0.5,
            }}
          >
            interior-designer-ai
          </div>
        </div>
        <div style={{ padding: "26px 28px 30px" }}>
          {lines.map((line, i) => (
            <div
              key={line.text}
              style={{
                fontFamily: MONO,
                fontSize: 25,
                lineHeight: 1.65,
                color: line.prompt ? CREAM : "rgba(244,239,230,0.55)",
                whiteSpace: "nowrap",
              }}
            >
              {line.prompt ? (
                <span style={{ color: ACCENT, marginRight: 10 }}>
                  {line.prompt}
                </span>
              ) : null}
              {typed[i]}
              {i === lines.length - 1 &&
              typed[i].length === 0 &&
              caretVisible ? (
                <span style={{ color: ACCENT }}>▌</span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EndCard({ t }: { t: number }) {
  const enter = interpolate(t, [36.2, 37.0], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exit = interpolate(t, [39.4, 40.0], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ backgroundColor: GROUND }}>
      <AbsoluteFill
        style={{
          opacity: Math.min(enter, exit),
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontFamily: BODY,
            fontSize: 76,
            fontWeight: 900,
            letterSpacing: -2,
            color: CREAM,
          }}
        >
          Interior Designer AI
        </div>
        <div
          style={{
            width: 240,
            height: 2,
            backgroundColor: ACCENT,
            margin: "30px 0 28px",
          }}
        />
        <div style={{ fontFamily: MONO, fontSize: 28, color: CREAM }}>
          bun install
        </div>
        <div
          style={{
            fontFamily: BODY,
            fontSize: 24,
            color: MUTED,
            marginTop: 18,
          }}
        >
          github.com/siegblink/interior-designer-ai
        </div>
        <div
          style={{
            fontFamily: MONO,
            fontSize: 16,
            letterSpacing: 5,
            color: ACCENT,
            marginTop: 22,
          }}
        >
          MIT · OPEN SOURCE
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function Launch() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const focus = track(t);
  const width = SRC_W * focus.s;
  const height = SRC_H * focus.s;
  const tx = Math.min(0, Math.max(1080 - width, 540 - focus.x * focus.s));
  const ty = Math.min(0, Math.max(1920 - height, 960 - focus.y * focus.s));

  const nameFade = interpolate(t, [0.4, 1.0, 9.6, 10.2], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const terminalDim = t >= 29.2 && t <= 33.6 ? 0.55 : 0;
  const toGround = interpolate(t, [35.9, 36.2], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: GROUND, fontFamily: BODY }}>
      <Audio src={staticFile("launch-vo.mp3")} />
      <Audio
        src={staticFile("launch-music.mp3")}
        volume={(f) => {
          const time = f / fps;
          const inGain = interpolate(time, [0, 1.2], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const outGain = interpolate(time, [36.5, 39.8], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return 0.22 * inGain * outGain;
        }}
      />

      {t < 36.2 && (
        <AbsoluteFill style={{ opacity: 1 - toGround }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: SRC_W,
              height: SRC_H,
              transform: `translate(${tx}px, ${ty}px) scale(${focus.s})`,
              transformOrigin: "top left",
            }}
          >
            <Img
              src={staticFile("assets/app-screenshot.png")}
              style={{ width: SRC_W, height: SRC_H, display: "block" }}
            />
            {/* the one action: click Generate Design, the result flashes below */}
            <div
              style={{
                position: "absolute",
                left: 900,
                top: 1883,
                width: 2600,
                height: 509,
                backgroundColor: "#FFFFFF",
                opacity: interpolate(t, [1.05, 1.45, 2.2], [0, 0.22, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            />
            <div
              style={{
                position: "absolute",
                left: interpolate(t, [0.4, 1.0], [1280, 1146], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                top: interpolate(t, [0.4, 1.0], [1410, 1269], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                opacity: interpolate(t, [0.4, 0.6, 2.7, 3.0], [0, 1, 1, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            >
              <svg width={40} height={40} viewBox="0 0 24 24">
                <path
                  d="M4 2 L20 12 L12 14 L9 21 Z"
                  fill="#FFFFFF"
                  stroke="#111111"
                  strokeWidth={1.4}
                />
              </svg>
            </div>
            <div
              style={{
                position: "absolute",
                left: 1124,
                top: 1247,
                width: 44,
                height: 44,
                borderRadius: 22,
                border: "2px solid #FFFFFF",
                opacity: interpolate(t, [1.0, 1.5], [0.9, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                transform: `scale(${0.6 + 1.2 * interpolate(t, [1.0, 1.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })})`,
                transformOrigin: "center",
              }}
            />
          </div>

          {/* dim the UI so the type leads, then a scrim under the headline */}
          <AbsoluteFill style={{ backgroundColor: "#080706", opacity: 0.2 }} />
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(180deg, rgba(8,7,6,0.94) 0%, rgba(8,7,6,0.84) 26%, rgba(8,7,6,0.42) 44%, rgba(8,7,6,0) 60%)",
            }}
          />
          <AbsoluteFill
            style={{ backgroundColor: "#080706", opacity: terminalDim }}
          />

          <div
            style={{
              position: "absolute",
              top: 62,
              left: 72,
              fontFamily: MONO,
              fontSize: 18,
              letterSpacing: 6,
              color: "rgba(244,239,230,0.72)",
              opacity: nameFade,
            }}
          >
            INTERIOR DESIGNER AI
          </div>

          <BigText
            t={t}
            from={0.4}
            to={5.1}
            lines={["ONE PHOTO.", "A NEW ROOM."]}
            size={96}
          />
          <BigText
            t={t}
            from={5.2}
            to={10.2}
            lines={["TURNS A PHOTO", "INTO A DESIGN."]}
            size={84}
          />
          <BigText
            t={t}
            from={10.5}
            to={13.95}
            lines={["8 THEMES.", "7 ROOM TYPES."]}
            size={88}
          />
          <BigText
            t={t}
            from={14.1}
            to={20.5}
            lines={["FAITHFUL →", "BOLD."]}
            size={92}
          />
          <BigText
            t={t}
            from={20.7}
            to={24.85}
            lines={["DRAG. COMPARE.", "DOWNLOAD."]}
            size={84}
          />
          {t >= 20.7 && t < 24.85 ? (
            <>
              <div
                style={{
                  position: "absolute",
                  left: 72,
                  top: 1883 * focus.s + ty + 22,
                  fontFamily: MONO,
                  fontSize: 16,
                  letterSpacing: 6,
                  color: "rgba(244,239,230,0.85)",
                  textShadow: "0 2px 12px rgba(0,0,0,0.8)",
                }}
              >
                BEFORE
              </div>
              <div
                style={{
                  position: "absolute",
                  right: 72,
                  top: 1883 * focus.s + ty + 22,
                  fontFamily: MONO,
                  fontSize: 16,
                  letterSpacing: 6,
                  color: "rgba(244,239,230,0.85)",
                  textShadow: "0 2px 12px rgba(0,0,0,0.8)",
                }}
              >
                AFTER
              </div>
            </>
          ) : null}
          <BigText
            t={t}
            from={25.0}
            to={29.3}
            lines={["OPEN SOURCE.", "MIT."]}
            size={92}
            sub="~1¢ / DESIGN"
          />

          <Terminal t={t} />

          <BigText
            t={t}
            from={33.2}
            to={35.95}
            lines={["YOUR ROOM.", "ONE PHOTO AWAY."]}
            size={84}
          />
        </AbsoluteFill>
      )}

      {t >= 36.0 && <EndCard t={t} />}
    </AbsoluteFill>
  );
}
