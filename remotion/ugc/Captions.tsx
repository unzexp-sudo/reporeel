import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export type CaptionWord = {
  text: string;
  start: number;
  end: number;
};

export type CaptionLine = {
  start: number;
  end: number;
  text: string;
  words: CaptionWord[];
};

/**
 * Karaoke captions: one line at a time, the spoken word highlighted. Timings
 * come from the ElevenLabs character alignment (see scripts/generate-ugc-vo.mjs).
 */
export function Captions({ lines }: { lines: CaptionLine[] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  let line: CaptionLine | null = null;
  for (const candidate of lines) {
    if (candidate.start <= time + 0.04) line = candidate;
  }
  if (!line) return null;

  // Keep the last line on screen briefly, then let it go.
  if (time > line.end + 0.5) return null;

  const enter = interpolate(time, [line.start, line.start + 0.16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 56,
        right: 56,
        bottom: 118,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: 16,
          rowGap: 2,
          maxWidth: 968,
          opacity: enter,
          transform: `translateY(${(1 - enter) * 28}px)`,
        }}
      >
        {line.words.map((word, index) => {
          const active = time >= word.start - 0.02 && time <= word.end + 0.02;
          return (
            <span
              key={`${line.start}-${index}`}
              style={{
                display: "inline-block",
                fontFamily: '"Arial Black", "Helvetica Neue", Arial, sans-serif',
                fontSize: 60,
                fontWeight: 900,
                lineHeight: 1.1,
                letterSpacing: -1.2,
                textTransform: "uppercase",
                color: active ? "#FFDE59" : "#FFFFFF",
                WebkitTextStroke: "2.5px #191320",
                textShadow:
                  "0 5px 0 rgba(25,19,32,0.55), 0 12px 26px rgba(25,19,32,0.4)",
                transform: `scale(${active ? 1.06 : 1})`,
                transformOrigin: "center bottom",
              }}
            >
              {word.text}
            </span>
          );
        })}
      </div>
    </div>
  );
}
