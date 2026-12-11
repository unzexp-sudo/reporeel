# Reference format analysis — hyper-UGC ad (the 45s OpenArt clip)

Source file: openart-…-generated-metadata_1796971011219_ad9682a3.mp4

## Technical read

| Property | Value |
| --- | --- |
| Duration | 45.04s |
| Video | 720x1280 (9:16), H.264, 24 fps, yuv420p, 42.1 MB |
| Audio | AAC, 48 kHz stereo, ~132 kbps |
| Shape | one continuous AI-generated UGC ad with hard cuts baked in |

This is effectively a single-pass generative ad: 45s is HappyWan's maximum clip
length, 24 fps is its default frame rate, and 720x1280 is exactly the 720P 9:16
output. That single-pass approach costs $4.50 at standard tier (45 x $0.10) and
leaves no control over UI/text, so we reproduce the format with a hybrid, not a
single generation.

## Transcript (ElevenLabs Scribe)

> You're about to spend 3,000 dollars on a room you'll hate. That sofa looked
> perfect in the store. In your living room, disaster. But what if you could see
> it before you buy? A brand-new open-source tool just dropped. Show it one photo
> of your room, pick a style, and seconds later, your whole room is transformed.
> No way. Try any style, any color. Find the look you love before you spend a
> cent. Want the name? Not here. Find it on RepoReel. Link in bio.

~105 words in 45s (2.3 wps). One continuous VO, no on-screen paragraphs.

## Beat breakdown (from scene cuts at 5.0 / 10.9 / 15.7 / 23.6 / 34.6 / 37.8 / 43.8s)

| Time | What is on screen | Text overlay | Job |
| --- | --- | --- | --- |
| 0.0-5.0 | Dark room, extreme close-ups, screen glow | $3,000 / STOP | Loss-aversion hook with a number |
| 5.0-10.9 | Bright room, host medium shot, gesturing, exasperated | — | Concrete problem story |
| 10.9-15.7 | Phone + laptop, product UI, hand pointing | 1. Snap | Reveal + step 1 |
| 15.7-23.6 | Laptop + phone, room previews, cursor | 2. Pick a style | Step 2 + first proof |
| 23.6-34.6 | Multiple transformed rooms, slow pans; shocked host cutaway | — | Payoff montage |
| 34.6-37.8 | Host smiling to camera | — | Relief / authenticity beat |
| 37.8-43.8 | Host talking, points at laptop with the product | — | Withholding CTA |
| 43.8-45.0 | Black card, RepoReel wordmark | RepoReel | End card |

Eight visible shots; average shot ~5.6s, but the demo section cuts at 3-8s and
the montage runs 11s with internal movement. No burned-in captions.

## Why it works (the mechanics to copy)

1. **Loss before gain.** The first sentence names a real financial loss ($3,000)
   and the emotion (hate the room you bought). It never starts with the repo.
2. **Specific, everyday failure.** The sofa looked right in the store, wrong at
   home. One image everyone has lived.
3. **Tool reveal as news.** 'A brand-new open-source tool just dropped.' The repo
   is presented as an event, not a product page.
4. **Numbered demo steps.** 1. Snap -> 2. Pick a style -> result. Three verbs,
   each under 4 words, on screen. The viewer can replay it from memory.
5. **Proof over claims.** Before/after rooms do the selling; the host only
   narrates. This is why screen/result captures must be real.
6. **Reaction as authenticity.** 'No way.' and a cutaway of genuine surprise.
   It sells the result without a single benchmark.
7. **Withholding CTA.** 'Want the name? Not here. Find it on RepoReel. Link in
   bio.' The ad deliberately refuses the name to force a profile visit.
8. **Music-driven pacing.** One continuous bed, two SFX (a gasp on the payoff, a
   soft whoosh into the CTA), VO 150-165 wpm.

## How we replicate it at 30-40s, 720p standard

Target: 35s, 87-96 words, 1080x1920 master (720p AI source), hybrid assembly.

| Slot | Seconds | Source | AI cost |
| --- | --- | --- | --- |
| Hook | 0-3 | custom lip-synced host clip (I2V) or bank clip | $0.30 |
| Problem | 3-7 | bank host clip, tighter crop | $0 |
| Reveal | 7-10 | bank host clip | $0 |
| Step 1-3 | 10-22 | real screen captures in phone/laptop mock (Remotion) | $0 |
| Payoff | 22-25 | host reaction bank clip over the real result still | $0 |
| CTA | 25-33 | custom lip-synced CTA clip or bank smile clip + logo | $0.40 |
| End card | 33-35 | Remotion wordmark | $0 |

Recipes:

| Recipe | AI per video | Fits $1.50? |
| --- | --- | --- |
| Bank-only (host bank reused, real screens) | $0 | yes |
| Custom hook + CTA (7s) | $0.70 | yes |
| Custom hook + CTA + 5s real-result hero | $1.20 | yes |
| 35s single-pass generation | $3.50 | no |
| 45s single-pass (the reference) | $4.50 | no |

The host bank is six 2-4s clips (18s total, $1.80 one-off) that cover: hook stare,
problem sigh, reveal lean, shock reaction, CTA smile, desk b-roll. See
marketing/video/ugc-host-bank.plan.json. Per-video custom lip-sync is only for
the hook and CTA on launch picks.

## Production checklist

1. Script: use the live format in marketing/formats/current.md (hyper-UGC v1).
   Three samples already pass marketing/scripts/check-scripts.mjs at 35s.
2. Voice: ElevenLabs, 150-165 wpm, one voice, close-mic phone tone. Duck music
   to -18 dB under the VO; master -14 LUFS, -1 dBTP.
3. Host: generate the bank once from the approved Mira reference image (first
   frame), fixed seed, silent clips, standard happywan 720P. Add the reference
   URL to marketing/video/ugc-host-bank.plan.json before the first live run.
4. Screens: capture the actual repo page, README, terminal and result; place in
   phone/laptop mocks in Remotion. Never let the model generate UI or text.
5. Assembly: template at marketing/video/templates/hyper-ugc-35s.v1.json; wire
   into a Remotion composition (extend the existing remotion/ugc pieces).
6. Compliance: run scripts/ugc-lint.ts on every script (blocks first-person
   claims and promises), keep the AiDisclosure badge on, enable the platform AI
   label, save provenance source.json.
7. Render: 1080x1920, 30 fps, H.264 High CRF 18, AAC 320 kbps. Conform the 24fps
   AI clips to 30fps during assembly.

## Where it lives in the repo

- Format: marketing/formats/hyper-ugc.v1.md (live copy: marketing/formats/current.md)
- Samples: Script C blocks in marketing/scripts/{haydenschmitty--floorplan,
  thedotmack--claude-mem, affaan-m--ECC}.md
- Shot template: marketing/video/templates/hyper-ugc-35s.v1.json
- Host bank: marketing/video/ugc-host-bank.plan.json (generator-compatible)
- Policy gate: scripts/ugc-lint.ts, src/server/video/ugc-policy.ts
- Disclosure: remotion/ugc/AiDisclosure.tsx

## Risks specific to copying this reference

- **The reference shows a fabricated product UI.** Its 'Transform Your Space'
  app screens look AI-generated. We must use real captures of the actual repo,
  otherwise we are inventing evidence.
- **Wardrobe drift.** The reference host's framing/wardrobe drifted from the
  approved Mira spec (closed neckline). Lock the reference image and re-check
  every clip against marketing/style-contracts/ai-ugc.v1.md.
- **Disclosure.** Hyper-real + undisclosed is the fastest way to platform
  suppression. Badge, platform label, caption line and provenance, every time.
- **Single-pass temptation.** One 45s generation is simple but costs 3-4x the
  hybrid and cannot show real UI or control text. Do not stream it.
