import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Avatar, type Expression } from "./Avatar";
import { Captions, type CaptionLine } from "./Captions";

export type InteriorDesignerUGCProps = {
  lines: CaptionLine[];
};

const ACCENT = "#FF5C8A";
const INK = "#191320";

export function InteriorDesignerUGC({ lines }: InteriorDesignerUGCProps) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const progress = frame / Math.max(1, durationInFrames - 1);

  const expression: Expression = t < 3.4 ? "shocked" : "excited";
  const mouthOpen =
    t < 3.4 ? 1 : 0.3 + 0.7 * Math.abs(Math.sin(t * 9.1) * Math.sin(t * 3.3));
  const blink = frame % 96 < 4 ? 0.08 : 1;
  const sparkle = expression === "excited" ? 0.55 + 0.45 * Math.sin(t * 5) : 0;

  const bob = Math.sin(t * 1.9) * 7;
  const tilt = Math.sin(t * 1.4) * 1.3;

  const screenIn = spring({
    frame: frame - 6,
    fps,
    config: { damping: 200 },
    durationInFrames: 26,
  });
  const cameraIn = spring({
    frame: frame - 14,
    fps,
    config: { damping: 200 },
    durationInFrames: 26,
  });
  const hookIn = spring({
    frame,
    fps,
    config: { damping: 11, mass: 0.6, stiffness: 150 },
    durationInFrames: 18,
  });
  const hookOut = interpolate(t, [2.85, 3.45], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Slow "screen recording" pan: theme controls first, then the before/after
  // comparison. Values are tuned against the 3680x2392 app screenshot.
  const panX = interpolate(
    t,
    [0, 4, 12, 19, 27, 34, 40],
    [-343, -343, -390, -380, -380, -410, -450],
    { extrapolateRight: "clamp" },
  );
  const panY = interpolate(
    t,
    [0, 4, 12, 19, 27, 34, 40],
    [-171, -195, -260, -585, -585, -560, -520],
    { extrapolateRight: "clamp" },
  );
  const zoom = interpolate(t, [0, 19, 27, 40], [1.32, 1.38, 1.43, 1.5], {
    extrapolateRight: "clamp",
  });

  const chipIn = interpolate(t, [3.3, 3.9], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F6D9CF",
        fontFamily: '"Helvetica Neue", Arial, sans-serif',
      }}
    >
      <Audio src={staticFile("vo.mp3")} />

      {/* warm bedroom-ish backdrop */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(155deg, #FFE9D6 0%, #F7C9D8 46%, #D9C7FF 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 760,
          height: 760,
          borderRadius: "50%",
          background: "#FFB38A",
          filter: "blur(90px)",
          opacity: 0.55,
          left: -230 + Math.sin(t * 0.4) * 26,
          top: -180,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 620,
          height: 620,
          borderRadius: "50%",
          background: "#B79BFF",
          filter: "blur(90px)",
          opacity: 0.5,
          right: -200,
          bottom: 120 + Math.cos(t * 0.35) * 24,
        }}
      />

      {/* screen recording card */}
      <div
        style={{
          position: "absolute",
          top: 200,
          left: 40,
          width: 1000,
          height: 840,
          borderRadius: 38,
          overflow: "hidden",
          border: `9px solid ${INK}`,
          background: "#0B0A12",
          boxShadow: "0 42px 90px rgba(70,35,80,0.35)",
          opacity: screenIn,
          transform: `translateY(${(1 - screenIn) * 90}px) rotate(${-1.1 + Math.sin(t * 0.4) * 0.3}deg)`,
        }}
      >
        <div
          style={{
            height: 54,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 20px",
            background: INK,
          }}
        >
          {["#FF6B6B", "#FFD166", "#5BD6A2"].map((color) => (
            <div
              key={color}
              style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color }}
            />
          ))}
          <div
            style={{
              marginLeft: 14,
              flex: 1,
              height: 30,
              borderRadius: 15,
              background: "rgba(255,255,255,0.09)",
              display: "flex",
              alignItems: "center",
              paddingLeft: 16,
              color: "rgba(255,255,255,0.62)",
              fontSize: 15,
              letterSpacing: 0.3,
              fontFamily: '"SF Mono", Menlo, monospace',
              overflow: "hidden",
              whiteSpace: "nowrap",
            }}
          >
            interior-designer-ai.vercel.app
          </div>
        </div>
        <div style={{ position: "relative", width: "100%", height: 778, overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
              transformOrigin: "top left",
            }}
          >
            <Img
              src={staticFile("assets/app-screenshot.png")}
              style={{ width: 1560, height: 1014, display: "block" }}
            />
          </div>
        </div>
      </div>

      {/* face cam */}
      <div
        style={{
          position: "absolute",
          left: 44,
          top: 930,
          width: 460,
          height: 590,
          borderRadius: 34,
          overflow: "hidden",
          border: "8px solid #FFF9F0",
          background: "linear-gradient(165deg, #FFDCC6 0%, #C7B2FF 100%)",
          boxShadow: "0 30px 70px rgba(60,30,70,0.4)",
          transform: `translateX(${(1 - cameraIn) * -70}px)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `translateY(${bob}px) rotate(${tilt}deg)`,
          }}
        >
          <Avatar
            expression={expression}
            mouthOpen={mouthOpen}
            blink={blink}
            sparkle={sparkle}
          />
        </div>
        <div
          style={{
            position: "absolute",
            left: 16,
            bottom: 16,
            background: "rgba(25,19,32,0.82)",
            color: "#fff",
            borderRadius: 999,
            padding: "7px 16px",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 2,
            textTransform: "uppercase",
          }}
        >
          ● REPOREEL
        </div>
      </div>

      {/* handle */}
      <div
        style={{
          position: "absolute",
          top: 44,
          left: 46,
          color: "rgba(25,19,32,0.55)",
          fontSize: 28,
          fontWeight: 800,
          letterSpacing: 0.5,
        }}
      >
        @reporeel
      </div>

      {/* hook sticker */}
      <div
        style={{
          position: "absolute",
          top: 36,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          opacity: hookOut,
          transform: `scale(${hookIn}) rotate(-4deg)`,
        }}
      >
        <div
          style={{
            background: "#FFE14D",
            color: INK,
            border: `6px solid ${INK}`,
            borderRadius: 18,
            padding: "10px 32px 14px",
            fontFamily: '"Arial Black", "Helvetica Neue", Arial, sans-serif',
            fontSize: 78,
            fontWeight: 900,
            letterSpacing: -3,
            boxShadow: "0 16px 0 rgba(25,19,32,0.2)",
            whiteSpace: "nowrap",
          }}
        >
          WAIT WHAT?!
        </div>
      </div>

      {/* facts chip, balances the handle once the hook is gone */}
      <div
        style={{
          position: "absolute",
          top: 44,
          right: 46,
          display: "flex",
          gap: 10,
          opacity: chipIn,
        }}
      >
        <div
          style={{
            background: "rgba(25,19,32,0.82)",
            color: "#fff",
            borderRadius: 999,
            padding: "9px 18px",
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 1.6,
          }}
        >
          MIT · OPEN SOURCE
        </div>
      </div>

      <Captions lines={lines} />

      {/* progress bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          width: "100%",
          height: 9,
          background: "rgba(25,19,32,0.14)",
        }}
      >
        <div
          style={{
            width: `${progress * 100}%`,
            height: "100%",
            background: ACCENT,
          }}
        />
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 42%, transparent 52%, rgba(70,35,80,0.2) 100%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "#000",
          opacity: interpolate(frame, [durationInFrames - 12, durationInFrames - 1], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />
    </AbsoluteFill>
  );
}
