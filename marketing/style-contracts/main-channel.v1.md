# Style contract — main channel `reporeel` v1

Immutable once referenced by a render. Any change ships as `v2`.

Scope: every video published by the main account and its two burner accounts.
Burners use the same contract — that is the point of the experiment: only the
hook varies, never the craft.

## Canvas and encode

| Property | Value |
| --- | --- |
| Resolution | 1080 × 1920 (9:16) |
| Frame rate | 30 fps |
| Codec | H.264 High, yuv420p, CRF 18 |
| Audio | AAC 48 kHz, 320 kbps, stereo |
| Loudness | −14 LUFS integrated, true peak ≤ −1 dBTP |
| Max size | ≤ 40 MB per 60s (uploader limits) |

Safe zones (nothing essential outside):

- Top 240 px — platform chrome
- Bottom 420 px — caption UI, progress bar, CTA
- Right 140 px — action rail
- Left/right 48 px margin for body text

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| `ink` | `#0B0A09` | background base |
| `paper` | `#FAFAF9` | text, panels |
| `violet` | `#6D5EF5` | brand accent, progress, key word |
| `amber` | `#FFB020` | numbers, alerts, "watch this" |
| `success` | `#16A34A` | proof, checkmarks, gains |
| `line` | `#2A2623` | dividers, card borders |

Only one accent may be dominant in a frame. Violet for identity, amber for the
number the viewer should remember. Never both at equal weight.

## Type

| Role | Font | Size | Weight |
| --- | --- | --- | --- |
| Hook | Geist Sans | 96 px | 700, −2% tracking |
| Body super | Geist Sans | 72 px | 600 |
| Caption | Geist Sans | 64 px | 600 |
| Data / terminal | Geist Mono | 56 px | 500 |
| End card name | Geist Sans | 88 px | 700 |

Fonts are bundled, never fetched at render time. Maximum two type sizes per frame.

## Motion grammar

1. **Snap, don't float.** Entrances use `cubic-bezier(0.16, 1, 0.3, 1)` at
   120–180 ms. Nothing eases longer than 400 ms except a deliberate hold.
2. **One idea per shot.** A cut happens when the sentence changes, not on a timer.
   Target 1 shot per 1.5–2.5s; never hold a static card longer than 3s.
3. **Numbers land.** When a figure appears it scales 92% → 100% in 140 ms and
   gets a 200 ms amber underline sweep.
4. **Terminal is a character.** CLI/README footage is framed at 78% scale on an
   ink card with a 1 px `line` border and a violet cursor blink at 1 Hz.
5. **No stock footage, no AI faces.** Screen recordings, UI motion and kinetic
   type only. A face is a real creator on camera, never generated.

## Voice

- One voice per channel, always. ElevenLabs, `ELEVENLABS_VOICE_ID_MAIN`.
- Stability 0.45, similarity 0.80, style 0.35, speed 1.0.
- Pace 145–165 wpm. A 40s script is 100–110 words — write to the count, do not
  speed up the read to fit.
- Read the hook 4% faster than the body. That is the only permitted variance.
- Pronunciation overrides live in `style-contracts/pronunciation.json`.

## Captions

- Burned in, never platform-auto. Two lines max, ≤ 32 characters per line.
- Bottom-anchored at 520 px from the bottom, 64 px Geist SemiBold on a `ink`
  pill at 72% opacity, 12 px radius, 24 px padding.
- The hook line is always captioned. No caption may cover a number on screen.
- Word-level highlight in `amber` for the single most important word per line.

## Audio

- Music bed at −22 LUFS, ducked to −30 LUFS under VO.
- No music in the first 0.4s — the first sound is the voice or a designed hit.
- One designed transition sound per cut, max. No whooshes on every cut.
- Silence is allowed for 0.3s before the CTA. It makes the CTA land.

## Structure (30–60s, flexible)

| Beat | Window | Job |
| --- | --- | --- |
| Hook | 0.0–3.0s | Tension, number, or negation. Never the repo name. |
| Context | 3.0–8.0s | The pain, in the viewer's words. |
| Proof | 8.0–28.0s | Show it working. Two concrete facts. |
| Payoff | 28.0–38.0s | What changes for the viewer tomorrow. |
| CTA | 38.0–45.0s | One action. Link in bio, or "comment X". |

Under 35s: drop Context to one line, keep Proof. Never drop the CTA.

## End card

1.5s hold, last frame of every video: brand mark, repo name in Geist 700, one
line of "what it does", `reporeel.app` in Geist Mono. No QR codes, no subscribe
animation, no spinning logo.

## Banned

Words: revolutionary, game-changer, unleash, supercharge, delve, seamless,
"in today's fast-paced world", "the future of", "10x your".

Patterns: fake urgency, invented benchmarks, screenshots of private data,
before/after health or income claims, engagement bait ("comment 1 if…").

## Lint thresholds (hard fail)

| Check | Threshold |
| --- | --- |
| Duration | 30.0–60.0s |
| Hook end | ≤ 3.2s |
| VO pace | ≤ 175 wpm sustained |
| Captions on hook | required |
| Caption chars | ≤ 32 per line, ≤ 2 lines |
| Loudness | −16 … −12 LUFS |
| True peak | ≤ −1 dBTP |
| Logo present | first 30 frames |
| End card | present, ≥ 1.2s |
| Safe-zone violations | 0 essential elements |
| Banned words | 0 |
