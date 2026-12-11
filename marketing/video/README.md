# RepoReel promo (Blender + Remotion)

The 30-second vertical ad: `out/reporeel-promo.mp4`.

```
marketing/video/blender_mascot.py   builds + renders the mascot and the room
remotion/promo/RepoReelPromo.tsx    composition, beats, text, confetti, CTA
```

## Why two layers

The mascot is real 3D, rendered in Blender at 150×150 (studio, transparent) and
270×480 (the room), then upscaled in Remotion with `image-rendering: pixelated`
— that is what produces the chunky voxel look. Everything else (type, chips,
confetti, terminal, stamps) is Remotion so it stays crisp at 1080×1920.

## Render

```bash
# 1. mascot + room sequences (≈4 min headless, writes .local-media/remotion/promo)
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --python marketing/video/blender_mascot.py

# 2. the video (≈2 min; system Chrome because the bundled shell is blocked here)
REMOTION_BROWSER_EXECUTABLE="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  npx remotion render remotion/index.ts RepoReelPromo out/reporeel-promo.mp4 --codec=h264 --crf=18
```

`npm run video:render:promo` does step 2 with the default browser.

## Beat sheet (30 s, 1080×1920, 30 fps)

| Time | Beat |
| --- | --- |
| 0.0–3.6 | Room hook: "TOO MANY AI TOOLS?" → "FIXED IN 60 SECONDS." |
| 3.6–7.2 | 1. Pick a tool (chips cycle) |
| 7.2–10.8 | 2. Watch the reel (phone player, 60 s countdown) |
| 10.8–14.4 | 3. Start using it (before → after) |
| 14.4–18.0 | Built on: Next.js 16 · React 19 · Tailwind 4 · Drizzle · pg-boss · DeepSeek |
| 18.0–22.0 | MIT stamp + `git clone` terminal |
| 22.0–30.0 | CTA: repo pill, star counter, mascot jump |

Assets in `.local-media/remotion/promo/` are generated and gitignored; the
pixel font comes from `.local-media/remotion/assets/PressStart2P-Regular.ttf`.
