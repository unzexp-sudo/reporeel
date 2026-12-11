import { AbsoluteFill, Audio, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Generic short-form reel: one hook, then beats, then an end card.
 *
 * Deliberately data-driven. Every script from the content pipeline renders
 * through this one composition, which is what keeps the channel visually
 * consistent without a bespoke template per repo.
 */
export type ScriptReelProps = {
  script: {
    hook: string;
    beats: { atSeconds: number; text: string; onScreen: string | null }[];
    hashtags: string[];
  };
  /** Final length; stretched when the narration runs past the script estimate. */
  durationSeconds: number;
  /** Path inside the Remotion public dir, e.g. "vo/abc.mp3". */
  voFile?: string | null;
  repoSlug: string;
  stars: number;
  forks: number;
};

const INK = "#0B0A09";
const PAPER = "#FAFAF9";
const VIOLET = "#6D5EF5";
const AMBER = "#FFB020";

function compact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

export const ScriptReel: React.FC<ScriptReelProps> = ({ script, durationSeconds, voFile, repoSlug, stars }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const hookEnd = 3;
  const endStart = Math.max(durationSeconds - 2.5, hookEnd + 1);
  const beats = script.beats;

  const index = beats.findIndex(
    (beat, i) => t >= beat.atSeconds && (i === beats.length - 1 || t < beats[i + 1].atSeconds),
  );
  const beat = index >= 0 ? beats[index] : beats[beats.length - 1];
  const beatStart = beat?.atSeconds ?? 0;

  const isHook = t < hookEnd;
  const isEnd = t >= endStart;

  const hookScale = spring({ frame, fps, config: { damping: 18, stiffness: 140 } });
  const beatIn = spring({ frame: frame - Math.round(beatStart * fps), fps, config: { damping: 20, stiffness: 160 } });

  const progress = interpolate(t, [0, durationSeconds], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: INK, fontFamily: "Helvetica, Arial, sans-serif" }}>
      {voFile ? <Audio src={staticFile(voFile)} /> : null}
      <AbsoluteFill
        style={{
          background: `radial-gradient(1120px 820px at 50% 28%, ${VIOLET}22, transparent 62%)`,
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          height: 8,
          width: `${progress * 100}%`,
          backgroundColor: VIOLET,
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 96,
          left: 64,
          right: 64,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 30,
          letterSpacing: 2,
          textTransform: "uppercase",
          color: PAPER,
          opacity: 0.62,
        }}
      >
        <span>RepoReel</span>
        <span>{compact(stars)} ★</span>
      </div>

      {isHook ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 96px" }}>
          <div
            style={{
              color: PAPER,
              fontSize: 96,
              fontWeight: 700,
              lineHeight: 1.04,
              letterSpacing: -2,
              textAlign: "center",
              transform: `scale(${0.9 + hookScale * 0.1})`,
              opacity: hookScale,
            }}
          >
            {script.hook}
          </div>
        </AbsoluteFill>
      ) : isEnd ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 96px", gap: 28 }}>
          <div style={{ color: VIOLET, fontSize: 40, letterSpacing: 4, textTransform: "uppercase" }}>
            RepoReel
          </div>
          <div style={{ color: PAPER, fontSize: 76, fontWeight: 700, letterSpacing: -1, textAlign: "center" }}>
            {repoSlug}
          </div>
          <div style={{ color: AMBER, fontSize: 38 }}>reporeel.app</div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ padding: "0 88px", justifyContent: "center" }}>
          <div
            style={{
              color: PAPER,
              fontSize: 66,
              fontWeight: 600,
              lineHeight: 1.18,
              letterSpacing: -1,
              opacity: interpolate(beatIn, [0, 1], [0, 1]),
              transform: `translateY(${(1 - beatIn) * 26}px)`,
            }}
          >
            {beat?.text}
          </div>
        </AbsoluteFill>
      )}

      {!isEnd && beat?.onScreen ? (
        <div
          style={{
            position: "absolute",
            left: 64,
            right: 64,
            bottom: 220,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              backgroundColor: `${INK}cc`,
              border: `2px solid ${VIOLET}`,
              borderRadius: 18,
              padding: "18px 30px",
              color: PAPER,
              fontSize: 44,
              fontWeight: 600,
            }}
          >
            {beat.onScreen}
          </div>
        </div>
      ) : null}

      <div
        style={{
          position: "absolute",
          bottom: 96,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          color: PAPER,
          opacity: 0.45,
          fontSize: 28,
          letterSpacing: 1,
        }}
      >
        <span>{repoSlug}</span>
        <span>{Math.round(durationSeconds)}s</span>
      </div>
    </AbsoluteFill>
  );
};
