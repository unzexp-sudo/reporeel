import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type RepoReelTestProps = {
  title: string;
  subtitle: string;
};

const COLORS = {
  background: "#070b14",
  text: "#f7f8ff",
  muted: "#9aa3b8",
  accent: "#7c5cff",
  accentSoft: "#22d3ee",
};

/**
 * Minimal 1080x1920 test composition. Plenty of room to replace the copy with
 * a generated script later; keep it dependency-free so renders stay
 * deterministic on CI.
 */
export const RepoReelTest = ({ title, subtitle }: RepoReelTestProps) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const titleRise = spring({
    frame,
    fps,
    config: { damping: 200 },
    durationInFrames: 40,
  });
  const titleY = interpolate(titleRise, [0, 1], [72, 0]);
  const titleOpacity = interpolate(frame, [0, 18], [0, 1], {
    extrapolateRight: "clamp",
  });

  const subtitleRise = spring({
    frame: frame - 14,
    fps,
    config: { damping: 200 },
    durationInFrames: 40,
  });
  const subtitleY = interpolate(subtitleRise, [0, 1], [40, 0]);
  const subtitleOpacity = interpolate(frame, [14, 34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const rule = interpolate(frame, [30, 84], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const glow = interpolate(frame, [0, durationInFrames], [0.8, 1.06], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.background,
        color: COLORS.text,
        fontFamily:
          '"Inter", "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif',
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -420,
          left: -380,
          width: 1500,
          height: 1500,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(124,92,255,0.38) 0%, rgba(34,211,238,0.12) 45%, transparent 70%)",
          transform: `scale(${glow})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -460,
          bottom: -520,
          width: 1400,
          height: 1400,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(34,211,238,0.16) 0%, transparent 65%)",
          transform: `scale(${2 - glow})`,
        }}
      />

      <AbsoluteFill
        style={{
          padding: "0 96px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 36,
        }}
      >
        <div
          style={{
            alignSelf: "flex-start",
            border: "1px solid rgba(247,248,255,0.18)",
            borderRadius: 999,
            padding: "12px 22px",
            fontSize: 26,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: COLORS.muted,
            opacity: subtitleOpacity,
          }}
        >
          Render test
        </div>

        <div
          style={{
            fontSize: 172,
            fontWeight: 700,
            letterSpacing: -6,
            lineHeight: 0.95,
            transform: `translateY(${titleY}px)`,
            opacity: titleOpacity,
          }}
        >
          {title}
        </div>

        <div
          style={{
            height: 2,
            width: "100%",
            background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.accentSoft}, transparent)`,
            transform: `scaleX(${rule})`,
            transformOrigin: "left center",
          }}
        />

        <div
          style={{
            fontSize: 42,
            lineHeight: 1.35,
            color: COLORS.muted,
            maxWidth: 820,
            transform: `translateY(${subtitleY}px)`,
            opacity: subtitleOpacity,
          }}
        >
          {subtitle}
        </div>
      </AbsoluteFill>

      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          bottom: 96,
          display: "flex",
          justifyContent: "space-between",
          fontSize: 24,
          letterSpacing: 3,
          color: "rgba(154,163,184,0.8)",
          fontFamily: '"SF Mono", "JetBrains Mono", Menlo, monospace',
        }}
      >
        <span>REMOTION 4 · 30 FPS</span>
        <span>1080 × 1920</span>
      </div>
    </AbsoluteFill>
  );
};
