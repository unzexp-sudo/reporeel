import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export type StoryWord = { text: string; start: number; end: number };
export type StoryLine = {
  start: number;
  end: number;
  text: string;
  words: StoryWord[];
};

/** Restrained film subtitles: one sentence card at a time, no karaoke. */
export function Subtitles({ lines }: { lines: StoryLine[] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  let line: StoryLine | null = null;
  for (const candidate of lines) {
    if (candidate.start <= time + 0.02) line = candidate;
  }
  if (!line) return null;
  if (time > line.end + 0.9) return null;

  const fadeIn = interpolate(time, [line.start, line.start + 0.28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(time, [line.end + 0.45, line.end + 0.9], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 80,
        right: 80,
        bottom: 168,
        display: "flex",
        justifyContent: "center",
        opacity: Math.min(fadeIn, fadeOut),
      }}
    >
      <div
        style={{
          maxWidth: 900,
          textAlign: "center",
          fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
          fontSize: 33,
          fontWeight: 400,
          letterSpacing: 0.6,
          lineHeight: 1.42,
          color: "rgba(247,242,233,0.92)",
          textShadow: "0 2px 18px rgba(0,0,0,0.85), 0 1px 3px rgba(0,0,0,0.9)",
        }}
      >
        {line.text}
      </div>
    </div>
  );
}
