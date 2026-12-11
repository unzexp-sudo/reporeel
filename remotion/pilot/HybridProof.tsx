import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * 6s hybrid proof:
 * 0.0–3.2  OpenArt/Happywan plate (mascot on a real desk)
 * 3.2–5.0  real app UI, exact copy
 * 5.0–6.0  end card with the exact repo URL
 */

const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const MONO = '"SF Mono", Menlo, Monaco, monospace';
const CREAM = "#F4EFE6";
const GOLD = "#FFD166";
const TERRA = "#FFB08A";
const INK = "#0B0A09";

const fade = (f: number, from: number, to: number) =>
  interpolate(f, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

function Kicker({
  text,
  y,
  opacity = 1,
}: {
  text: string;
  y: number;
  opacity?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        textAlign: "center",
        fontFamily: SANS,
        fontSize: 22,
        fontWeight: 600,
        letterSpacing: 7,
        color: "#D8C7B0",
        textTransform: "uppercase",
        opacity,
      }}
    >
      {text}
    </div>
  );
}

function Headline({
  text,
  y,
  color,
  size = 96,
  opacity = 1,
  scale = 1,
}: {
  text: string;
  y: number;
  color: string;
  size?: number;
  opacity?: number;
  scale?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        textAlign: "center",
        fontFamily: SANS,
        fontSize: size,
        fontWeight: 800,
        letterSpacing: -3,
        lineHeight: 1.02,
        color,
        opacity,
        transform: `scale(${scale})`,
        transformOrigin: "center",
        textShadow: "0 8px 40px rgba(0,0,0,0.55)",
      }}
    >
      {text}
    </div>
  );
}

export const HybridProof = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const clipEnd = 3.2;
  const uiStart = 3.2;
  const endStart = 5.0;

  const line1 = spring({
    frame: frame - 6,
    fps,
    config: { damping: 200, mass: 0.6 },
  });
  const line2 = spring({
    frame: frame - 36,
    fps,
    config: { damping: 200, mass: 0.6 },
  });
  const uiIn = spring({
    frame: frame - 96,
    fps,
    config: { damping: 200, mass: 0.7 },
  });

  return (
    <AbsoluteFill style={{ backgroundColor: INK, overflow: "hidden" }}>
      {/* ---------- AI plate ---------- */}
      <Sequence from={0} durationInFrames={96} layout="none">
        <AbsoluteFill>
          <div
            style={{
              position: "absolute",
              inset: 0,
              transform: `scale(${1 + 0.035 * (t / clipEnd)})`,
            }}
          >
            <OffthreadVideo
              src={staticFile("pilot/happywan.mp4")}
              muted={false}
              volume={0.22}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(180deg, rgba(8,7,6,0.55) 0%, rgba(8,7,6,0.05) 38%, rgba(8,7,6,0.15) 72%, rgba(8,7,6,0.65) 100%)",
            }}
          />
          <Kicker text="Interior Designer AI" y={112} opacity={line1} />
          <Headline
            text="ONE PHOTO."
            y={214}
            color={CREAM}
            opacity={line1}
            scale={1.06 - 0.06 * line1}
          />
          <Headline
            text="A NEW ROOM."
            y={318}
            color={TERRA}
            opacity={line2}
            scale={1.06 - 0.06 * line2}
          />
          <div
            style={{
              position: "absolute",
              left: 56,
              bottom: 92,
              fontFamily: MONO,
              fontSize: 22,
              letterSpacing: 2,
              color: "#C9B8A8",
              opacity: fade(frame, 24, 40),
            }}
          >
            OPEN SOURCE · MIT · NEXT.JS 16
          </div>
        </AbsoluteFill>
      </Sequence>

      {/* ---------- real app UI ---------- */}
      {t >= uiStart && t < endStart && (
        <AbsoluteFill style={{ backgroundColor: "#0E0C0A" }}>
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 34%, rgba(201,123,90,0.18), transparent 62%)",
            }}
          />
          <Kicker text="The actual product" y={128} opacity={uiIn} />
          <Headline
            text="FIXED IN SECONDS."
            y={176}
            color={CREAM}
            size={78}
            opacity={uiIn}
            scale={1.04 - 0.04 * uiIn}
          />

          <div
            style={{
              position: "absolute",
              left: 40,
              top: 330 + 24 * (1 - uiIn),
              width: 1000,
              borderRadius: 18,
              overflow: "hidden",
              border: "1px solid rgba(255,255,255,0.14)",
              boxShadow: "0 40px 120px rgba(0,0,0,0.65)",
              opacity: uiIn,
              backgroundColor: "#151311",
            }}
          >
            <div
              style={{
                height: 38,
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "0 16px",
                backgroundColor: "#1B1815",
                borderBottom: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
                <div
                  key={c}
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: 99,
                    backgroundColor: c,
                  }}
                />
              ))}
              <div
                style={{
                  marginLeft: 14,
                  fontFamily: MONO,
                  fontSize: 14,
                  color: "#8A7A6A",
                }}
              >
                interior-design.localhost
              </div>
            </div>
            <Img
              src={staticFile("pilot/app-form.png")}
              style={{
                width: "100%",
                height: 432,
                objectFit: "cover",
                display: "block",
              }}
            />
          </div>

          <div
            style={{
              position: "absolute",
              left: 40,
              top: 848 + 24 * (1 - uiIn),
              width: 1000,
              borderRadius: 14,
              overflow: "hidden",
              border: "1px solid rgba(255,255,255,0.12)",
              boxShadow: "0 30px 90px rgba(0,0,0,0.55)",
              opacity: uiIn,
              backgroundColor: "#151311",
            }}
          >
            <Img
              src={staticFile("pilot/compare-strip.png")}
              style={{
                width: "100%",
                height: 224,
                objectFit: "cover",
                display: "block",
              }}
            />
            {[
              { label: "BEFORE", left: 16 },
              { label: "AFTER", right: 16 },
            ].map((b) => (
              <div
                key={b.label}
                style={{
                  position: "absolute",
                  top: 14,
                  left: b.left,
                  right: b.right,
                  padding: "6px 12px",
                  borderRadius: 6,
                  backgroundColor: "rgba(10,8,6,0.72)",
                  fontFamily: SANS,
                  fontSize: 14,
                  fontWeight: 700,
                  letterSpacing: 2,
                  color: CREAM,
                  width: "fit-content",
                  marginLeft: b.right ? "auto" : undefined,
                }}
              >
                {b.label}
              </div>
            ))}
          </div>

          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 1170,
              display: "flex",
              justifyContent: "space-around",
              opacity: fade(frame, 108, 122),
            }}
          >
            {[
              ["8", "THEMES"],
              ["7", "ROOM TYPES"],
              ["~1¢", "PER DESIGN"],
            ].map(([n, l]) => (
              <div key={l} style={{ textAlign: "center" }}>
                <div
                  style={{
                    fontFamily: SANS,
                    fontSize: 56,
                    fontWeight: 800,
                    color: CREAM,
                    letterSpacing: -1,
                  }}
                >
                  {n}
                </div>
                <div
                  style={{
                    fontFamily: SANS,
                    fontSize: 16,
                    fontWeight: 600,
                    letterSpacing: 3,
                    color: "#8A7A6A",
                    marginTop: 6,
                  }}
                >
                  {l}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 1430,
              textAlign: "center",
              fontFamily: SANS,
              fontSize: 30,
              fontWeight: 600,
              color: "#C9B8A8",
              opacity: fade(frame, 112, 126),
            }}
          >
            Drag the divider. Compare. Download.
          </div>
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 1690,
              textAlign: "center",
              fontFamily: MONO,
              fontSize: 18,
              letterSpacing: 3,
              color: "#6F6154",
            }}
          >
            MIT · OPEN SOURCE · NEXT.JS 16 · REPLICATE AI
          </div>
        </AbsoluteFill>
      )}

      {/* ---------- end card ---------- */}
      {t >= endStart && (
        <AbsoluteFill style={{ backgroundColor: INK }}>
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 38%, rgba(201,123,90,0.22), transparent 62%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 560,
              textAlign: "center",
              fontFamily: MONO,
              fontSize: 22,
              letterSpacing: 5,
              color: "#8A7A6A",
            }}
          >
            OPEN SOURCE · MIT
          </div>
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 640,
              textAlign: "center",
              fontFamily: MONO,
              fontSize: 30,
              color: "#C9B8A8",
            }}
          >
            github.com/siegblink/
          </div>
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 686,
              textAlign: "center",
              fontFamily: SANS,
              fontSize: 52,
              fontWeight: 800,
              letterSpacing: -1,
              color: CREAM,
            }}
          >
            interior-designer-ai
          </div>
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 840,
              textAlign: "center",
              fontFamily: SANS,
              fontSize: 86,
              fontWeight: 800,
              letterSpacing: -2,
              color: GOLD,
            }}
          >
            ⭐ STAR IT
          </div>
          <div
            style={{
              position: "absolute",
              left: 340,
              right: 340,
              top: 1000,
              height: 1,
              backgroundColor: "rgba(255,209,102,0.35)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 1040,
              textAlign: "center",
              fontFamily: MONO,
              fontSize: 20,
              letterSpacing: 2,
              color: "#6F6154",
            }}
          >
            ONE PHOTO. A NEW ROOM. IN SECONDS.
          </div>
        </AbsoluteFill>
      )}

      {/* ---------- audio ---------- */}
      <Sequence from={6} layout="none">
        <Audio src={staticFile("pilot/vo.mp3")} volume={1} />
      </Sequence>
      <Sequence from={96} durationInFrames={30} layout="none">
        <Audio src={staticFile("pixel/whoosh.wav")} volume={0.4} />
      </Sequence>
      <Sequence from={150} durationInFrames={30} layout="none">
        <Audio src={staticFile("pixel/ding.wav")} volume={0.35} />
      </Sequence>
    </AbsoluteFill>
  );
};
