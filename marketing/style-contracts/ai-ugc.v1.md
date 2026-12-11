# Style contract — AI-UGC format `ai-ugc` v1

Immutable once referenced by a render. Any change ships as `v2`.
Applies to burner accounts first; the main channel stays on `main-channel.v1`
(no AI faces) until a v2 is agreed. Policy: `docs/AI-UGC-POLICY.md`.

## Canvas and encode

Identical to `main-channel.v1`: 1080×1920, 30 fps, H.264 High CRF 18, AAC 48 kHz
320 kbps, −14 LUFS, ≤ 40 MB/60s. Safe zones unchanged (top 240, bottom 420,
right 140, 48 px side margins).

## Presenter (Mira)

- Wholly fictional, invented, adult; not resembling any real person.
- Locked reference sheet from `marketing/actors/ai-ugc-actor.md`; the same
  reference image + seed feeds every generation. Record reference id and seed in
  provenance.
- Wardrobe: oatmeal oversized cardigan over a **closed** high round-neck
  charcoal T-shirt; code-bracket pin; dark smartwatch. No bare shoulders, no
  low-cut necklines, no swimwear, no bed/bedroom framing.
- Framing: phone front-camera, head and shoulders, arm's length, slightly tilted,
  looking into the lens. Hands empty.
- Room: home-office desk per the actor spec. Any screen in shot must be a **real
  composited capture**, not AI-generated UI.

## Disclosure (mandatory, all four)

1. `AiDisclosureBadge` visible for the full video ("AI presenter · fictional").
2. Platform AI-generated/synthetic toggle enabled at upload.
3. Caption states the presenter is AI and fictional; repo facts are real.
4. `source.json` provenance record saved beside the render.

## Copy

Allowed: "this repo does X" (verified), who it is for, one concrete number from
the repo, how to start, one CTA.

Forbidden: first-person lived experience ("I use/used/built/my workflow"), income
or health outcomes, "guaranteed"/"100%"/"always works" unless the repo states it
(and then attribute it), invented benchmarks, AI-generated evidence, real-person
or brand endorsement.

Text rules: hook ≤ 9 words, lands in ≤ 3 s; 145–165 wpm; one idea per shot;
1 shot per 1.5–2.5 s; no more than two type sizes per frame.

## Review checklist (human, before publish)

- [ ] Disclosed on screen for the full duration
- [ ] Platform label enabled
- [ ] Caption discloses AI + fictional
- [ ] No first-person claims or outcome promises
- [ ] Every claim traceable to the repo facts
- [ ] Wardrobe/framing matches the actor spec (no drift)
- [ ] Screens/terminals are real captures, not generated
- [ ] `source.json` present with actor version, seed/reference, disclosures
- [ ] `ugc-lint` passes with no blockers
