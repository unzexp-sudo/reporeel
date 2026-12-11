import type { CSSProperties } from "react";

/**
 * Original illustrated UGC avatar. Deliberately flat and graphic so it renders
 * identically in Chrome on any machine, and so it never looks like a real
 * person's likeness.
 */

export type Expression = "shocked" | "excited";

type AvatarProps = {
  expression: Expression;
  mouthOpen: number;
  blink: number;
  sparkle: number;
};

const HAIR = "#241C2B";
const HAIR_LIGHT = "#3E2F4C";
const INK = "#3A2430";
const SKIN = "#F7D6B8";
const SKIN_SHADE = "#EEC3A0";
const MOUTH = "#7E2F3C";
const TONGUE = "#E98A94";

function Eye({ cx, cy, wide, blink }: { cx: number; cy: number; wide: boolean; blink: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(1 ${Math.max(0.05, blink)}) translate(${-cx} ${-cy})`}>
      <ellipse cx={cx} cy={cy} rx={wide ? 42 : 37} ry={wide ? 45 : 40} fill="#FFFDF8" />
      <circle cx={cx} cy={cy + 2} r={wide ? 20 : 29} fill="#4B2C1E" />
      <circle cx={cx} cy={cy + 3} r={wide ? 10 : 15} fill="#170D08" />
      <circle cx={cx - 9} cy={cy - 11} r={wide ? 8 : 9} fill="#FFFFFF" />
      <circle cx={cx + 10} cy={cy + 11} r={4} fill="#FFFFFF" opacity={0.85} />
    </g>
  );
}

function Star({ x, y, size, opacity }: { x: number; y: number; size: number; opacity: number }) {
  return (
    <path
      d={`M${x} ${y - size} Q${x + size * 0.18} ${y - size * 0.18} ${x + size} ${y} Q${x + size * 0.18} ${y + size * 0.18} ${x} ${y + size} Q${x - size * 0.18} ${y + size * 0.18} ${x - size} ${y} Q${x - size * 0.18} ${y - size * 0.18} ${x} ${y - size} Z`}
      fill="#FFE58A"
      opacity={opacity}
    />
  );
}

export function Avatar({ expression, mouthOpen, blink, sparkle }: AvatarProps) {
  const wide = expression === "shocked";
  const open = Math.max(0, Math.min(1, mouthOpen));

  return (
    <svg viewBox="0 0 600 800" width="100%" height="100%" style={{ display: "block" }}>
      <defs>
        <linearGradient id="avatar-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FBE0C8" />
          <stop offset="100%" stopColor={SKIN} />
        </linearGradient>
        <linearGradient id="avatar-hair" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor={HAIR_LIGHT} />
          <stop offset="45%" stopColor={HAIR} />
          <stop offset="100%" stopColor="#191221" />
        </linearGradient>
        <linearGradient id="avatar-sweater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FAF2E6" />
          <stop offset="100%" stopColor="#E8D6C2" />
        </linearGradient>
      </defs>

      {/* hair mass behind the head */}
      <ellipse cx={300} cy={342} rx={198} ry={224} fill="url(#avatar-hair)" />

      {/* neck + shoulders */}
      <path d="M258 470 L342 470 L352 574 L248 574 Z" fill={SKIN_SHADE} />
      <path
        d="M92 800 C92 652 168 576 300 576 C432 576 508 652 508 800 Z"
        fill="url(#avatar-sweater)"
      />
      <path
        d="M242 580 Q300 642 358 580 L370 608 Q300 676 230 608 Z"
        fill="#E5D3BF"
      />

      {/* ears */}
      <ellipse cx={154} cy={366} rx={26} ry={35} fill={SKIN} />
      <ellipse cx={446} cy={366} rx={26} ry={35} fill={SKIN} />
      <path d="M150 352 Q160 368 152 382" stroke={SKIN_SHADE} strokeWidth={5} fill="none" strokeLinecap="round" />
      <path d="M450 352 Q440 368 448 382" stroke={SKIN_SHADE} strokeWidth={5} fill="none" strokeLinecap="round" />

      {/* face */}
      <ellipse cx={300} cy={340} rx={148} ry={170} fill="url(#avatar-skin)" />

      {/* side locks over the shoulders */}
      <path
        d="M128 300 C108 410 106 522 118 648 C126 662 152 666 168 656 C154 540 152 420 172 340 Z"
        fill={HAIR}
      />
      <path
        d="M472 300 C492 410 494 522 482 648 C474 662 448 666 432 656 C446 540 448 420 428 340 Z"
        fill={HAIR}
      />

      {/* eyebrows */}
      <path
        d={wide ? "M224 270 Q252 246 280 266" : "M224 286 Q252 268 280 282"}
        stroke={INK}
        strokeWidth={8}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={wide ? "M376 270 Q348 246 320 266" : "M376 286 Q348 268 320 282"}
        stroke={INK}
        strokeWidth={8}
        strokeLinecap="round"
        fill="none"
      />

      <Eye cx={246} cy={356} wide={wide} blink={blink} />
      <Eye cx={354} cy={356} wide={wide} blink={blink} />

      {/* blush */}
      <ellipse cx={206} cy={420} rx={34} ry={18} fill="#FF8FA3" opacity={wide ? 0.26 : 0.42} />
      <ellipse cx={394} cy={420} rx={34} ry={18} fill="#FF8FA3" opacity={wide ? 0.26 : 0.42} />

      {/* nose */}
      <path d="M296 404 Q300 411 306 406" stroke="#D89C7A" strokeWidth={4.5} fill="none" strokeLinecap="round" />

      {/* mouth */}
      {wide ? (
        <g>
          <ellipse cx={300} cy={462} rx={17} ry={23} fill={MOUTH} />
          <ellipse cx={300} cy={471} rx={12} ry={10} fill={TONGUE} />
        </g>
      ) : (
        <g>
          <path
            d={`M266 442 Q300 ${452 + open * 22} 334 442 Q300 ${458 + open * 34} 266 442 Z`}
            fill={MOUTH}
          />
          <path
            d={`M274 445 Q300 ${450 + open * 10} 326 445 Q300 ${452 + open * 12} 274 445 Z`}
            fill="#FFF6EE"
            opacity={0.92}
          />
          <ellipse
            cx={300}
            cy={458 + open * 30}
            rx={14}
            ry={3 + open * 8}
            fill={TONGUE}
            opacity={0.95}
          />
        </g>
      )}

      {/* fringe */}
      <path
        d="M156 320 C150 200 214 132 300 132 C386 132 450 200 444 320 C424 286 404 268 382 262 C372 300 352 322 332 316 C322 286 312 266 300 266 C288 266 278 286 268 316 C248 322 228 300 218 262 C196 268 176 286 156 320 Z"
        fill="url(#avatar-hair)"
      />
      <path
        d="M202 202 Q300 160 398 202"
        stroke={HAIR_LIGHT}
        strokeWidth={16}
        fill="none"
        strokeLinecap="round"
        opacity={0.5}
      />

      {/* hair clip */}
      <g transform="translate(198 250) rotate(-16)">
        <rect x={-24} y={-9} width={48} height={18} rx={9} fill="#FF7FA2" />
        <rect x={-24} y={-9} width={48} height={6} rx={3} fill="#FFB3C7" />
      </g>

      {/* excited sparkles */}
      <g opacity={sparkle}>
        <Star x={112} y={176} size={26} opacity={0.9} />
        <Star x={498} y={150} size={20} opacity={0.8} />
        <Star x={472} y={430} size={16} opacity={0.7} />
        <Star x={88} y={452} size={13} opacity={0.6} />
      </g>
    </svg>
  );
}

export const avatarFill: CSSProperties = { width: "100%", height: "100%" };
