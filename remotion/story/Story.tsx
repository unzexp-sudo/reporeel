import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { mixPalettes, PALETTES } from "./palettes";
import { Room } from "./Room";
import { Subtitles, type StoryLine } from "./Subtitles";

export type StoryProps = {
  lines: StoryLine[];
};

const TITLE_FONT = '"Didot", "Bodoni 72", Georgia, "Times New Roman", serif';
const BODY_FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

const ease = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const ROOM_TYPES = [
  "Living",
  "Bedroom",
  "Kitchen",
  "Bath",
  "Dining",
  "Office",
  "Kids",
];

function Slam({
  t,
  from,
  to,
  text,
  sub,
  size = 112,
  serif = false,
  y = 0,
  color = "#F7EFE2",
}: {
  t: number;
  from: number;
  to: number;
  text: string;
  sub?: string;
  size?: number;
  serif?: boolean;
  y?: number;
  color?: string;
}) {
  if (t < from || t >= to) return null;
  const enter = clamp01((t - from) / 0.12);
  const exit = clamp01((to - t) / 0.12);
  const scale = 1.28 - 0.28 * ease(enter);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: Math.min(enter, exit),
        transform: `translateY(${y}px) scale(${scale})`,
        pointerEvents: "none",
      }}
    >
      <div style={{ textAlign: "center", padding: "0 60px" }}>
        <div
          style={{
            fontFamily: serif ? TITLE_FONT : BODY_FONT,
            fontSize: size,
            fontWeight: serif ? 400 : 900,
            letterSpacing: serif ? 2 : -3,
            lineHeight: 0.98,
            color,
            textTransform: serif ? "none" : "uppercase",
            textShadow: "0 12px 60px rgba(0,0,0,0.65)",
          }}
        >
          {text}
        </div>
        {sub ? (
          <div
            style={{
              marginTop: 22,
              fontFamily: BODY_FONT,
              fontSize: 22,
              letterSpacing: 7,
              color: "rgba(247,239,226,0.78)",
              textTransform: "uppercase",
            }}
          >
            {sub}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function StyleTag({
  t,
  from,
  to,
  name,
  index,
}: {
  t: number;
  from: number;
  to: number;
  name: string;
  index: number;
}) {
  if (t < from || t >= to) return null;
  const enter = clamp01((t - from) / 0.1);
  return (
    <div
      style={{
        position: "absolute",
        left: 84,
        bottom: 300,
        color: "#F7EFE2",
        opacity: enter,
        transform: `translateY(${(1 - enter) * 22}px)`,
        textShadow: "0 4px 26px rgba(0,0,0,0.6)",
      }}
    >
      <div
        style={{
          width: 64,
          height: 1,
          backgroundColor: "rgba(247,239,226,0.5)",
          marginBottom: 18,
        }}
      />
      <div
        style={{
          fontFamily: BODY_FONT,
          fontSize: 16,
          letterSpacing: 6,
          opacity: 0.6,
          marginBottom: 8,
        }}
      >
        {String(index).padStart(2, "0")}
      </div>
      <div style={{ fontFamily: TITLE_FONT, fontSize: 62, letterSpacing: 2 }}>
        {name}
      </div>
    </div>
  );
}

export function Story({ lines }: StoryProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const on = (from: number, to: number) => t >= from && t < to;

  const flashAt = (cut: number, power: number) =>
    interpolate(t, [cut - 0.01, cut, cut + 0.13], [0, power, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  const flash = Math.max(
    flashAt(0.78, 0.9),
    flashAt(3.05, 0.45),
    flashAt(16.9, 0.6),
    flashAt(25.15, 0.4),
    flashAt(27.0, 0.4),
    flashAt(35.36, 0.75),
  );

  const shake = (cut: number, amp: number, dur = 0.4) => {
    const d = t - cut;
    if (d < 0 || d > dur) return { x: 0, y: 0 };
    const k = Math.pow(1 - d / dur, 2) * amp;
    return { x: Math.sin(d * 131) * k, y: Math.cos(d * 97) * k };
  };
  const sh1 = shake(0.78, 24);
  const sh2 = shake(16.9, 18);
  const sh3 = shake(35.36, 16);

  const strobePalette = [
    PALETTES.modern,
    PALETTES.boho,
    PALETTES.coastal,
    PALETTES.midcentury,
  ][Math.floor((t - 18.72) / 0.14) % 4];

  const strength = clamp01((t - 21.28) / 3.0);
  const strengthPalette = mixPalettes(
    PALETTES.modern,
    PALETTES.midcentury,
    strength,
  );

  const toBlack = interpolate(t, [39.3, 40.4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const endFade =
    interpolate(t, [40.7, 41.7], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) *
    interpolate(t, [45.5, 46.4], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#050505",
        fontFamily: BODY_FONT,
        overflow: "hidden",
      }}
    >
      <Audio src={staticFile("story-vo.mp3")} />
      <Audio
        src={staticFile("story-music.mp3")}
        volume={(f) => {
          const time = f / fps;
          const inGain = interpolate(time, [0, 0.6], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const outGain = interpolate(time, [43.5, 46.3], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return 0.28 * inGain * outGain;
        }}
      />

      {/* 0.0 — the room as it is */}
      {on(0, 0.78) && (
        <AbsoluteFill
          style={{ transform: `scale(${1 + 0.05 * ease(t / 0.78)})` }}
        >
          <Room palette={PALETTES.empty} furnish={0} light={0.32} dust={t} />
        </AbsoluteFill>
      )}

      {/* 1.2 — rebuilt */}
      {on(0.78, 3.1) && (
        <AbsoluteFill
          style={{
            transform: `translate(${sh1.x}px, ${sh1.y}px) scale(${
              1.22 -
              0.22 * ease(clamp01((t - 0.78) / 0.5)) +
              0.03 * clamp01((t - 0.78) / 2.3)
            })`,
          }}
        >
          <Room palette={PALETTES.boho} furnish={1} light={1} dust={t} />
          <div
            style={{
              position: "absolute",
              top: 112,
              left: 84,
              fontFamily: BODY_FONT,
              fontSize: 16,
              letterSpacing: 7,
              color: "rgba(46,33,26,0.62)",
              opacity: clamp01((t - 0.95) / 0.4),
            }}
          >
            AI INTERIOR DESIGN
          </div>
        </AbsoluteFill>
      )}

      {/* 3.1 — one photograph */}
      {on(3.1, 4.25) && (
        <AbsoluteFill>
          <AbsoluteFill
            style={{
              transform: "scale(1.1)",
              filter: "brightness(0.45) blur(3px)",
            }}
          >
            <Room palette={PALETTES.empty} furnish={0} light={0.2} dust={t} />
          </AbsoluteFill>
          <AbsoluteFill style={{ backgroundColor: "rgba(3,4,8,0.5)" }} />
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 800,
              transform: `translate(-50%, -50%) rotate(-3deg) scale(${1.12 - 0.12 * ease(clamp01((t - 3.1) / 0.3))})`,
            }}
          >
            <div
              style={{
                width: 500,
                padding: "22px 22px 80px",
                background: "#F4EDE2",
                boxShadow: "0 50px 140px rgba(0,0,0,0.7)",
              }}
            >
              <div
                style={{
                  width: 456,
                  height: 540,
                  position: "relative",
                  overflow: "hidden",
                  backgroundColor: "#0A0C12",
                }}
              >
                <Room
                  palette={PALETTES.empty}
                  furnish={0}
                  light={0.55}
                  dust={t}
                  boxes={false}
                  viewBox="90 210 900 1080"
                />
                <ScanLine t={t} from={3.15} to={4.2} />
              </div>
              <div
                style={{
                  marginTop: 16,
                  textAlign: "center",
                  fontFamily: TITLE_FONT,
                  fontStyle: "italic",
                  fontSize: 32,
                  color: "#4A3B31",
                  opacity: 0.65,
                }}
              >
                our room
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 4.25 — title */}
      {on(4.25, 6.15) && (
        <AbsoluteFill style={{ backgroundColor: "#050505" }}>
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 45%, rgba(140,86,42,0.28) 0%, transparent 62%)",
            }}
          />
          <Slam
            t={t}
            from={4.32}
            to={6.15}
            text="Interior Designer AI"
            sub="ONE PHOTO · ANY ROOM · SECONDS"
            serif
            size={90}
          />
        </AbsoluteFill>
      )}

      {/* 6.15 — breathe */}
      {on(6.15, 8.4) && (
        <AbsoluteFill
          style={{
            transform: `scale(${1.0 + 0.05 * clamp01((t - 6.15) / 2.25)})`,
          }}
        >
          <Room palette={PALETTES.boho} furnish={1} light={0.95} dust={t} />
        </AbsoluteFill>
      )}

      {/* 8.4 — one click */}
      {on(8.4, 9.44) && (
        <AbsoluteFill>
          <AbsoluteFill
            style={{
              transform: "scale(1.12)",
              filter: "brightness(0.4) blur(3px)",
            }}
          >
            <Room palette={PALETTES.empty} furnish={0} light={0.2} dust={t} />
          </AbsoluteFill>
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 800,
              transform: "translate(-50%, -50%) rotate(-3deg) scale(1.05)",
            }}
          >
            <div
              style={{
                width: 500,
                padding: "22px 22px 80px",
                background: "#F4EDE2",
                boxShadow: "0 50px 140px rgba(0,0,0,0.7)",
              }}
            >
              <div
                style={{
                  width: 456,
                  height: 540,
                  position: "relative",
                  overflow: "hidden",
                  backgroundColor: "#0A0C12",
                }}
              >
                <Room
                  palette={PALETTES.empty}
                  furnish={0}
                  light={0.55}
                  dust={t}
                  boxes={false}
                  viewBox="90 210 900 1080"
                />
                <ScanLine t={t} from={8.45} to={9.4} />
              </div>
            </div>
          </div>
          <Slam
            t={t}
            from={8.46}
            to={9.44}
            text="One click"
            size={86}
            y={-420}
          />
        </AbsoluteFill>
      )}

      {/* 9.44 — ControlNet / bones */}
      {on(9.44, 12.4) && (
        <AbsoluteFill>
          <Room
            palette={PALETTES.boho}
            furnish={1}
            light={1}
            dust={t}
            viewBox="110 240 440 720"
          />
          <Slam
            t={t}
            from={9.5}
            to={10.55}
            text="ControlNet"
            size={90}
            y={380}
          />
          <Slam
            t={t}
            from={10.6}
            to={12.4}
            text="reads the bones"
            size={86}
            y={380}
          />
        </AbsoluteFill>
      )}

      {/* 12.4 — the window */}
      {on(12.4, 14.56) && (
        <AbsoluteFill>
          <Room
            palette={PALETTES.boho}
            furnish={1}
            light={1}
            dust={t}
            viewBox="150 300 380 620"
          />
          <Slam
            t={t}
            from={12.45}
            to={14.56}
            text="The window"
            size={92}
            y={420}
          />
        </AbsoluteFill>
      )}

      {/* 14.56 — the doorway (type card) */}
      {on(14.56, 15.52) && (
        <AbsoluteFill style={{ backgroundColor: "#050505" }}>
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 50%, rgba(120,72,34,0.25) 0%, transparent 60%)",
            }}
          />
          <Slam
            t={t}
            from={14.58}
            to={15.52}
            text="The doorway"
            serif
            size={108}
          />
        </AbsoluteFill>
      )}

      {/* 15.52 — the light */}
      {on(15.52, 16.9) && (
        <AbsoluteFill>
          <Room
            palette={PALETTES.boho}
            furnish={1}
            light={1}
            dust={t}
            viewBox="430 1150 470 600"
          />
          <Slam
            t={t}
            from={15.56}
            to={16.9}
            text="The light"
            size={92}
            y={420}
          />
        </AbsoluteFill>
      )}

      {/* 16.9 — rebuilt everything else */}
      {on(16.9, 18.72) && (
        <AbsoluteFill
          style={{
            transform: `translate(${sh2.x}px, ${sh2.y}px) scale(${1.35 - 0.35 * ease(clamp01((t - 16.9) / 0.45))})`,
          }}
        >
          <Room palette={PALETTES.boho} furnish={1} light={0.98} dust={t} />
        </AbsoluteFill>
      )}

      {/* 18.72 — eight styles */}
      {on(18.72, 19.84) && (
        <AbsoluteFill>
          <Room palette={strobePalette} furnish={1} light={0.95} dust={t} />
          <Slam t={t} from={18.75} to={19.84} text="08 styles" size={138} />
        </AbsoluteFill>
      )}

      {/* 19.84 — seven rooms */}
      {on(19.84, 21.28) && (
        <AbsoluteFill style={{ backgroundColor: "#050505" }}>
          <Slam
            t={t}
            from={19.86}
            to={21.28}
            text="07 room types"
            size={118}
            y={-40}
          />
          <div
            style={{
              position: "absolute",
              left: 90,
              right: 90,
              bottom: 430,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "14px 26px",
            }}
          >
            {ROOM_TYPES.map((room, i) => (
              <span
                key={room}
                style={{
                  fontFamily: BODY_FONT,
                  fontSize: 18,
                  letterSpacing: 5,
                  color: "rgba(247,239,226,0.7)",
                  textTransform: "uppercase",
                  opacity: clamp01((t - 20.0 - i * 0.08) / 0.15),
                }}
              >
                {room}
              </span>
            ))}
          </div>
        </AbsoluteFill>
      )}

      {/* 21.28 — faithful to bold */}
      {on(21.28, 24.48) && (
        <AbsoluteFill>
          <Room palette={strengthPalette} furnish={1} light={0.95} dust={t} />
          <Slam
            t={t}
            from={21.32}
            to={22.42}
            text="From faithful"
            size={92}
            y={-430}
          />
          <Slam
            t={t}
            from={22.45}
            to={24.48}
            text="To full reimagination"
            size={84}
            y={-430}
          />
          <div
            style={{ position: "absolute", left: 96, right: 96, bottom: 330 }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: BODY_FONT,
                fontSize: 16,
                letterSpacing: 5,
                color: "rgba(247,239,226,0.7)",
                marginBottom: 12,
              }}
            >
              <span>FAITHFUL</span>
              <span>BOLD</span>
            </div>
            <div
              style={{ height: 3, backgroundColor: "rgba(247,239,226,0.25)" }}
            >
              <div
                style={{
                  width: `${strength * 100}%`,
                  height: "100%",
                  backgroundColor: "#F7EFE2",
                }}
              />
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 24.48 — modern + bohemian */}
      {on(24.48, 25.15) && (
        <AbsoluteFill>
          <Room palette={PALETTES.modern} furnish={1} light={0.95} dust={t} />
          <StyleTag t={t} from={24.48} to={25.15} name="Modern" index={1} />
        </AbsoluteFill>
      )}
      {on(25.15, 26.24) && (
        <AbsoluteFill>
          <Room palette={PALETTES.boho} furnish={1} light={0.95} dust={t} />
          <StyleTag t={t} from={25.15} to={26.24} name="Bohemian" index={2} />
        </AbsoluteFill>
      )}

      {/* 26.24 — coastal + mid-century */}
      {on(26.24, 27.0) && (
        <AbsoluteFill>
          <Room palette={PALETTES.coastal} furnish={1} light={1} dust={t} />
          <StyleTag t={t} from={26.24} to={27.0} name="Coastal" index={3} />
        </AbsoluteFill>
      )}
      {on(27.0, 28.48) && (
        <AbsoluteFill
          style={{
            transform: `scale(${1.14 - 0.14 * ease(clamp01((t - 27.0) / 0.35))})`,
          }}
        >
          <Room
            palette={PALETTES.midcentury}
            furnish={1}
            light={0.95}
            dust={t}
          />
          <StyleTag t={t} from={27.0} to={28.48} name="Mid-century" index={4} />
        </AbsoluteFill>
      )}

      {/* 28.48 — free to own */}
      {on(28.48, 29.52) && (
        <AbsoluteFill>
          <Room palette={PALETTES.boho} furnish={1} light={1} dust={t} />
          <Slam t={t} from={28.5} to={29.52} text="Free to own" size={124} />
        </AbsoluteFill>
      )}

      {/* 29.52 — a penny to run */}
      {on(29.52, 30.88) && (
        <AbsoluteFill>
          <Room
            palette={PALETTES.boho}
            furnish={1}
            light={1}
            dust={t}
            viewBox="430 1150 470 600"
          />
          <Slam t={t} from={29.55} to={30.88} text="1¢ to run" size={132} />
        </AbsoluteFill>
      )}

      {/* 30.88 — open source */}
      {on(30.88, 32.16) && (
        <AbsoluteFill style={{ backgroundColor: "#050505" }}>
          <Slam
            t={t}
            from={30.9}
            to={32.16}
            text="Open source"
            sub="GITHUB.COM/SIEGBLINK/INTERIOR-DESIGNER-AI"
            size={112}
          />
        </AbsoluteFill>
      )}

      {/* 32.16 — MIT */}
      {on(32.16, 33.36) && (
        <AbsoluteFill style={{ backgroundColor: "#050505" }}>
          <Slam t={t} from={32.18} to={33.36} text="MIT" size={210} serif />
        </AbsoluteFill>
      )}

      {/* 33.36 — no designer */}
      {on(33.36, 34.32) && (
        <AbsoluteFill>
          <Room palette={PALETTES.empty} furnish={0} light={0.35} dust={t} />
          <Slam t={t} from={33.38} to={34.32} text="No designer" size={112} />
        </AbsoluteFill>
      )}

      {/* 34.32 — no showroom */}
      {on(34.32, 35.36) && (
        <AbsoluteFill>
          <Room palette={PALETTES.empty} furnish={0} light={0.35} dust={t} />
          <Slam t={t} from={34.34} to={35.36} text="No showroom" size={112} />
        </AbsoluteFill>
      )}

      {/* 35.36 — no waiting */}
      {on(35.36, 36.56) && (
        <AbsoluteFill
          style={{
            transform: `translate(${sh3.x}px, ${sh3.y}px) scale(${1.22 - 0.22 * ease(clamp01((t - 35.36) / 0.3))})`,
          }}
        >
          <Room palette={PALETTES.boho} furnish={1} light={1} dust={t} />
          <Slam t={t} from={35.38} to={36.5} text="No waiting" size={132} />
        </AbsoluteFill>
      )}

      {/* 36.56 — the line */}
      {on(36.56, 40.4) && (
        <AbsoluteFill
          style={{
            transform: `scale(${1.0 + 0.1 * clamp01((t - 36.56) / 2.8)})`,
          }}
        >
          <Room palette={PALETTES.boho} furnish={1} light={0.85} dust={t} />
          <AbsoluteFill style={{ backgroundColor: "#000", opacity: toBlack }} />
        </AbsoluteFill>
      )}

      {/* end card */}
      {t >= 40.35 && (
        <AbsoluteFill style={{ backgroundColor: "#050505" }}>
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 50% 38%, rgba(120,76,44,0.22) 0%, transparent 62%)",
            }}
          />
          <AbsoluteFill
            style={{
              opacity: endFade,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                fontFamily: TITLE_FONT,
                fontSize: 82,
                letterSpacing: 2,
                color: "#F4EBDD",
                textAlign: "center",
                lineHeight: 1.08,
              }}
            >
              Interior Designer AI
            </div>
            <div
              style={{
                width: 320,
                height: 1,
                backgroundColor: "rgba(214,176,128,0.6)",
                margin: "34px 0 30px",
              }}
            />
            <div
              style={{
                fontFamily: BODY_FONT,
                fontSize: 25,
                letterSpacing: 1.2,
                color: "rgba(244,235,221,0.78)",
              }}
            >
              github.com/siegblink/interior-designer-ai
            </div>
            <div
              style={{
                marginTop: 22,
                fontFamily: BODY_FONT,
                fontSize: 17,
                letterSpacing: 5,
                color: "rgba(214,176,128,0.85)",
              }}
            >
              MIT · OPEN SOURCE · ~$0.01 / DESIGN
            </div>
            <div
              style={{
                position: "absolute",
                bottom: 120,
                fontFamily: BODY_FONT,
                fontSize: 14,
                letterSpacing: 6,
                color: "rgba(244,235,221,0.35)",
              }}
            >
              A REPOREEL SHORT
            </div>
          </AbsoluteFill>
        </AbsoluteFill>
      )}

      <AbsoluteFill
        style={{
          backgroundColor: "#FFF6E8",
          opacity: flash,
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />
      <Img
        src={staticFile("assets/grain.png")}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: 0.06,
          mixBlendMode: "overlay",
          transform: `translate(${((frame * 37) % 70) - 35}px, ${((frame * 61) % 70) - 35}px) scale(1.08)`,
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 44%, transparent 46%, rgba(0,0,0,0.55) 100%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 54,
          backgroundColor: "#050505",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 54,
          backgroundColor: "#050505",
        }}
      />

      <Subtitles
        lines={
          t < 40.3 &&
          !(t >= 4.25 && t < 6.15) &&
          !(t >= 14.56 && t < 15.52) &&
          !(t >= 19.84 && t < 21.28) &&
          !(t >= 30.88 && t < 33.36)
            ? lines
            : []
        }
      />
    </AbsoluteFill>
  );
}

function ScanLine({ t, from, to }: { t: number; from: number; to: number }) {
  if (t < from || t > to) return null;
  const progress = ease(clamp01((t - from) / (to - from)));
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: `${progress * 100}%`,
          height: 2,
          backgroundColor: "rgba(255,214,160,0.95)",
          boxShadow: "0 0 26px 8px rgba(255,196,128,0.55)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: `${progress * 100}%`,
          height: 90,
          transform: "translateY(-100%)",
          background:
            "linear-gradient(180deg, rgba(255,214,160,0) 0%, rgba(255,214,160,0.18) 100%)",
        }}
      />
    </>
  );
}
