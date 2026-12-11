import { useId } from "react";
import type { Palette } from "./palettes";

export type RoomProps = {
  palette: Palette;
  /** 0 = empty (boxes, bare walls), 1 = fully furnished. */
  furnish: number;
  /** Window / lamp brightness. */
  light: number;
  /** Seconds, drives the dust motes. */
  dust: number;
  viewBox?: string;
  boxes?: boolean;
};

/**
 * Flat-illustrated interior used by every shot in the film. One component,
 * different palettes and a furnish amount, so the room can transform rather
 * than cut between stock footage.
 */
export function Room({
  palette,
  furnish,
  light,
  dust,
  viewBox = "0 0 1080 1920",
  boxes = true,
}: RoomProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (name: string) => `${name}-${uid}`;
  const f = Math.max(0, Math.min(1, furnish));
  const lampStrength = 0.2 + 0.8 * f;

  const motes = Array.from({ length: 16 }, (_, i) => {
    const baseX = 70 + ((i * 149) % 940);
    const baseY = 320 + ((i * 227) % 1240);
    const drift = (dust * 16 + i * 61) % 280;
    const cx = baseX + Math.sin(dust * 0.5 + i * 1.7) * 16;
    const cy = baseY - drift;
    return (
      <circle
        key={i}
        cx={cx}
        cy={cy}
        r={1.6 + (i % 3) * 0.9}
        fill={palette.glow}
        opacity={0.16 + (i % 4) * 0.05}
      />
    );
  });

  return (
    <svg
      viewBox={viewBox}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ display: "block" }}
    >
      <defs>
        <linearGradient id={id("wall")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.wallTop} />
          <stop offset="100%" stopColor={palette.wallBottom} />
        </linearGradient>
        <linearGradient id={id("floor")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.floorTop} />
          <stop offset="100%" stopColor={palette.floorBottom} />
        </linearGradient>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.windowTop} />
          <stop offset="100%" stopColor={palette.windowBottom} />
        </linearGradient>
        <radialGradient id={id("sun")}>
          <stop offset="0%" stopColor={palette.glow} stopOpacity={0.95} />
          <stop offset="55%" stopColor={palette.glow} stopOpacity={0.35} />
          <stop offset="100%" stopColor={palette.glow} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={id("beam")} x1="0" y1="0" x2="0.55" y2="1">
          <stop offset="0%" stopColor={palette.glow} stopOpacity={0.55} />
          <stop offset="100%" stopColor={palette.glow} stopOpacity={0} />
        </linearGradient>
        <radialGradient id={id("lamp")}>
          <stop offset="0%" stopColor={palette.glow} stopOpacity={0.8} />
          <stop offset="60%" stopColor={palette.glow} stopOpacity={0.2} />
          <stop offset="100%" stopColor={palette.glow} stopOpacity={0} />
        </radialGradient>
      </defs>

      {/* wall + floor */}
      <rect
        x={0}
        y={0}
        width={1080}
        height={1310}
        fill={`url(#${id("wall")})`}
      />
      <rect
        x={0}
        y={1310}
        width={1080}
        height={610}
        fill={`url(#${id("floor")})`}
      />
      <g opacity={0.13} stroke={palette.woodDark} strokeWidth={2}>
        {[-120, 40, 200, 360, 520, 680, 840, 1000, 1160].map((x) => (
          <line key={x} x1={540} y1={1310} x2={x} y2={1920} />
        ))}
        <line x1={0} y1={1450} x2={1080} y2={1450} />
        <line x1={0} y1={1620} x2={1080} y2={1620} />
      </g>
      <rect
        x={0}
        y={1292}
        width={1080}
        height={20}
        fill={palette.woodDark}
        opacity={0.55}
      />

      {/* window */}
      <path
        d="M118 912 L118 430 Q118 232 320 232 Q522 232 522 430 L522 912 Z"
        fill={palette.frame}
      />
      <path
        d="M140 892 L140 438 Q140 258 320 258 Q500 258 500 438 L500 892 Z"
        fill={`url(#${id("sky")})`}
      />
      <circle cx={408} cy={474} r={50} fill="#FFF4E2" opacity={0.8 * light} />
      <circle
        cx={408}
        cy={474}
        r={78}
        fill="none"
        stroke={palette.glow}
        strokeWidth={2}
        opacity={0.35 * light}
      />
      <circle
        cx={408}
        cy={474}
        r={168}
        fill={`url(#${id("sun")})`}
        opacity={light}
      />
      <rect x={310} y={258} width={20} height={634} fill={palette.frame} />
      <rect x={140} y={596} width={360} height={16} fill={palette.frame} />
      <rect
        x={100}
        y={912}
        width={440}
        height={20}
        rx={5}
        fill={palette.frame}
      />
      <rect
        x={100}
        y={932}
        width={440}
        height={10}
        fill={palette.woodDark}
        opacity={0.35}
      />

      {/* sheer curtains */}
      <path
        d="M84 300 L150 300 L138 1300 Q112 1318 84 1300 Z"
        fill={palette.curtain}
        opacity={0.35}
      />
      <path
        d="M556 300 L490 300 L502 1300 Q528 1318 556 1300 Z"
        fill={palette.curtain}
        opacity={0.35}
      />

      {/* light beams */}
      <polygon
        points="150,905 490,905 866,1690 214,1748"
        fill={`url(#${id("beam")})`}
        opacity={0.34 * light}
      />
      <polygon
        points="250,905 360,905 560,1660 380,1690"
        fill={`url(#${id("beam")})`}
        opacity={0.22 * light}
      />

      {/* wall art */}
      <g opacity={0.55 + 0.45 * f}>
        <rect
          x={712}
          y={344}
          width={220}
          height={164}
          rx={6}
          fill={palette.frame}
        />
        <rect x={726} y={358} width={192} height={136} fill={palette.art1} />
        <circle cx={792} cy={426} r={34} fill={palette.art2} opacity={0.85} />
        <path
          d="M860 494 L920 494 L920 430 Q890 398 860 430 Z"
          fill={palette.art2}
          opacity={0.7}
        />
        <rect
          x={756}
          y={556}
          width={150}
          height={122}
          rx={5}
          fill={palette.frame}
        />
        <rect
          x={768}
          y={568}
          width={126}
          height={98}
          fill={palette.art2}
          opacity={0.85}
        />
      </g>

      {/* rug */}
      <g opacity={f}>
        <ellipse
          cx={540}
          cy={1636}
          rx={410}
          ry={132}
          fill={palette.rug}
          opacity={0.95}
        />
        <ellipse
          cx={540}
          cy={1636}
          rx={410}
          ry={132}
          fill="none"
          stroke={palette.rugEdge}
          strokeWidth={6}
          opacity={0.8}
        />
        <ellipse
          cx={540}
          cy={1636}
          rx={340}
          ry={100}
          fill="none"
          stroke={palette.rugEdge}
          strokeWidth={3}
          opacity={0.55}
        />
      </g>

      {/* sofa */}
      <g opacity={f} transform={`translate(0 ${(1 - f) * 36})`}>
        <rect
          x={250}
          y={1012}
          width={580}
          height={244}
          rx={52}
          fill={palette.sofaDark}
        />
        <rect
          x={268}
          y={1040}
          width={268}
          height={140}
          rx={28}
          fill={palette.sofaLight}
        />
        <rect
          x={552}
          y={1040}
          width={268}
          height={140}
          rx={28}
          fill={palette.sofaLight}
        />
        <rect
          x={224}
          y={1158}
          width={632}
          height={180}
          rx={38}
          fill={palette.sofa}
        />
        <rect
          x={198}
          y={1082}
          width={60}
          height={246}
          rx={28}
          fill={palette.sofaDark}
        />
        <rect
          x={822}
          y={1082}
          width={60}
          height={246}
          rx={28}
          fill={palette.sofaDark}
        />
        <rect
          x={262}
          y={1336}
          width={18}
          height={42}
          rx={6}
          fill={palette.woodDark}
        />
        <rect
          x={800}
          y={1336}
          width={18}
          height={42}
          rx={6}
          fill={palette.woodDark}
        />
        <path
          d="M820 1128 Q878 1156 862 1240 L824 1240 Z"
          fill={palette.art1}
          opacity={0.9}
        />
        <rect
          x={318}
          y={1088}
          width={92}
          height={64}
          rx={18}
          fill={palette.art2}
          opacity={0.85}
          transform="rotate(-8 364 1120)"
        />
        <rect
          x={648}
          y={1092}
          width={84}
          height={60}
          rx={17}
          fill={palette.rugEdge}
          opacity={0.8}
          transform="rotate(7 690 1122)"
        />
      </g>

      {/* coffee table */}
      <g opacity={f}>
        <rect
          x={388}
          y={1462}
          width={324}
          height={26}
          rx={10}
          fill={palette.wood}
        />
        <rect
          x={420}
          y={1488}
          width={16}
          height={86}
          rx={5}
          fill={palette.woodDark}
        />
        <rect
          x={664}
          y={1488}
          width={16}
          height={86}
          rx={5}
          fill={palette.woodDark}
        />
        <ellipse cx={548} cy={1432} rx={26} ry={30} fill={palette.art2} />
        <path
          d="M548 1402 L536 1352 M548 1402 L562 1354 M548 1402 L548 1348"
          stroke={palette.plantDark}
          strokeWidth={4}
          strokeLinecap="round"
        />
        <rect
          x={438}
          y={1444}
          width={96}
          height={14}
          rx={3}
          fill={palette.art1}
        />
        <rect
          x={446}
          y={1430}
          width={78}
          height={14}
          rx={3}
          fill={palette.art2}
        />
        {/* little table lamp */}
        <circle
          cx={636}
          cy={1398}
          r={112}
          fill={`url(#${id("lamp")})`}
          opacity={0.5 * light * lampStrength}
        />
        <ellipse cx={636} cy={1448} rx={20} ry={6} fill={palette.woodDark} />
        <rect x={633} y={1400} width={6} height={46} fill={palette.woodDark} />
        <path
          d="M600 1400 L672 1400 L686 1356 L586 1356 Z"
          fill={palette.curtain}
        />
        <path
          d="M600 1400 L672 1400 L675 1388 L597 1388 Z"
          fill={palette.glow}
          opacity={0.4 * light}
        />
      </g>

      {/* plant */}
      <g opacity={f}>
        <path
          d="M902 1368 L988 1368 L974 1472 L916 1472 Z"
          fill={palette.wood}
        />
        <path
          d="M902 1368 L988 1368 L984 1392 L906 1392 Z"
          fill={palette.woodDark}
          opacity={0.5}
        />
        <path
          d="M945 1370 Q900 1260 868 1152"
          stroke={palette.plantDark}
          strokeWidth={7}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M945 1370 Q976 1250 1012 1128"
          stroke={palette.plantDark}
          strokeWidth={7}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M945 1370 Q930 1240 906 1082"
          stroke={palette.plantDark}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M945 1370 Q1002 1268 1024 1198"
          stroke={palette.plantDark}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
        />
        <ellipse
          cx={862}
          cy={1140}
          rx={30}
          ry={13}
          fill={palette.plant}
          transform="rotate(-38 862 1140)"
        />
        <ellipse
          cx={1018}
          cy={1116}
          rx={28}
          ry={12}
          fill={palette.plant}
          transform="rotate(36 1018 1116)"
        />
        <ellipse
          cx={900}
          cy={1070}
          rx={26}
          ry={12}
          fill={palette.plant}
          transform="rotate(-18 900 1070)"
        />
        <ellipse
          cx={1030}
          cy={1188}
          rx={24}
          ry={11}
          fill={palette.plant}
          transform="rotate(28 1030 1188)"
        />
        <ellipse
          cx={944}
          cy={1030}
          rx={22}
          ry={10}
          fill={palette.plant}
          transform="rotate(6 944 1030)"
        />
      </g>

      {/* moving boxes (empty state) */}
      <g opacity={boxes ? 1 - f : 0}>
        <rect
          x={700}
          y={1330}
          width={150}
          height={132}
          rx={4}
          fill={palette.box}
        />
        <rect
          x={756}
          y={1330}
          width={16}
          height={132}
          fill={palette.woodDark}
          opacity={0.25}
        />
        <rect
          x={700}
          y={1354}
          width={150}
          height={10}
          fill={palette.woodDark}
          opacity={0.18}
        />
        <rect
          x={770}
          y={1258}
          width={122}
          height={86}
          rx={4}
          fill={palette.box}
        />
        <rect
          x={770}
          y={1272}
          width={122}
          height={9}
          fill={palette.woodDark}
          opacity={0.2}
        />
        <rect
          x={812}
          y={1258}
          width={14}
          height={86}
          fill={palette.woodDark}
          opacity={0.22}
        />
      </g>

      {/* dust */}
      <g>{motes}</g>
    </svg>
  );
}
