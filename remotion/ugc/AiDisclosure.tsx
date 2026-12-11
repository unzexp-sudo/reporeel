import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Disclosure overlays for AI-presented UGC.
 *
 * The badge is persistent (platform rules and common sense both want the viewer
 * to know at every moment that the presenter is synthetic); the intro card is
 * optional extra context. Both are designed to sit inside the channel's safe
 * zones: 48px side margins and below the 240px top chrome.
 */

const INK = "#0B0A09";
const PAPER = "#FAFAF9";
const VIOLET = "#6D5EF5";

export function AiDisclosureBadge({ label = "AI presenter · fictional" }: { label?: string }) {
  return (
    <div
      style={{
        position: "absolute",
        top: 264,
        left: 48,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 16px",
        borderRadius: 999,
        backgroundColor: "rgba(11,10,9,0.82)",
        border: `1px solid ${VIOLET}`,
        color: PAPER,
        fontFamily: "Helvetica, Arial, sans-serif",
        fontSize: 24,
        fontWeight: 600,
        letterSpacing: 0.2,
      }}
    >
      <span style={{ color: VIOLET, fontSize: 26 }}>✦</span>
      {label}
    </div>
  );
}

export function AiDisclosureIntro({
  label = "This presenter is AI-generated. The repo facts are real.",
  durationSeconds = 2.4,
}: {
  label?: string;
  durationSeconds?: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(
    frame,
    [0, Math.round(0.25 * fps), Math.round((durationSeconds - 0.4) * fps), Math.round(durationSeconds * fps)],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity }}>
      <div
        style={{
          maxWidth: 820,
          padding: "28px 36px",
          borderRadius: 20,
          backgroundColor: INK,
          border: `2px solid ${VIOLET}`,
          color: PAPER,
          textAlign: "center",
          fontFamily: "Helvetica, Arial, sans-serif",
          fontSize: 40,
          fontWeight: 600,
          lineHeight: 1.25,
        }}
      >
        {label}
      </div>
    </AbsoluteFill>
  );
}
