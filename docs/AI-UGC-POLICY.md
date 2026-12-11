# AI-UGC policy (hyper-realistic synthetic presenters)

Status: **proposed v1** — applies from the first hyper-real UGC video.
Companion format contract: `marketing/style-contracts/ai-ugc.v1.md`.
Actor spec: `marketing/actors/ai-ugc-actor.md` ("Mira").

## 1. The decision

Hyper-real AI UGC is the highest-risk content type this channel can ship. We
allow it, but only as a **disclosed fictional presenter**, never as a fake user:

| Tier | Content | Allowed? |
| --- | --- | --- |
| **Green** | Abstract AI scenery, backgrounds, plates, mascot, kinetic type, real screen recordings | Yes, already shipping |
| **Amber** | A wholly fictional, clearly disclosed AI presenter as **host/narrator**, burner accounts first, no lived-experience claims | Yes, under this policy |
| **Red** | Undisclosed realistic AI face; AI persona claiming personal use/results; AI clone of a real person; sexualised AI persona for a developer brand; AI-generated UI or repository evidence | **Never** |

The image that prompted this doc drifts from our own actor spec and sits at the
edge of **red** on two counts — see §3.

## 2. Why this is risky (not legal advice)

| Risk | What it means for us |
| --- | --- |
| **FTC endorsement rules (US)** | Fabricated testimonials and fake "user" endorsements are deceptive. An AI presenter saying "I use this daily" is a fabricated testimonial, even if the claim itself is true of someone. |
| **Platform AI labels** | TikTok requires AI-generated content disclosure and propagates C2PA; Meta requires an "AI info" label for photorealistic AI; YouTube requires altered/synthetic disclosure. Missing labels risk removal, demonetisation and reach suppression. |
| **EU AI Act transparency** | Deepfake/synthetic content must be disclosed in a clear, machine-readable way. Our persistent badge + metadata covers the spirit; C2PA covers the machine-readable part where supported. |
| **Likeness / right of publicity** | A synthetic face that resembles a real person is a legal problem regardless of intent. The actor must be invented, and we must be able to show it. |
| **Voice** | Cloned or synthetic voice needs consent/licence and disclosure wherever the platform asks. |
| **Brand trust** | The dev audience is unusually allergic to fake personas. Discovery of an undisclosed one is unrecoverable; a disclosed one is forgettable. |

## 3. The sample image: what went wrong and the fix

The generated image is hyper-real and technically good, but it **diverged from
the approved Mira spec**: the spec locks an oatmeal oversized cardigan over a
**high round-neck charcoal T-shirt, closed neckline**; the image shows a low-cut
tank top with a bare shoulder and heavy chest emphasis. Three problems:

1. **Brand/audience mismatch.** The dev-tool audience reads this as a
   "AI thirst trap" account, not a tool-review channel; it also invites platform
   and workplace-filter risk.
2. **Spec drift.** Hyper-real generation drifts unless the reference is locked.
3. **Hallucinated evidence.** The neon sign, code and shelf books are AI-invented
   pseudo-text. If a viewer pauses, the "proof" is fake — unacceptable for a
   channel whose product is truth about repos.

Fixes, effective immediately:

- **Reference sheet lock:** one approved Mira reference image + fixed seed /
  reference-image input for every shot; store the reference id in provenance.
- **Wardrobe/framing rules** in the format contract: closed neckline, cardigan,
  head-and-shoulders, no bare shoulders/cleavage emphasis, no swimwear, no
  "bedroom" framing.
- **Never AI-generate UI or repo evidence.** Screens, terminals and README text
  are real captures composited in Remotion; only the person and the room are
  generated.

## 4. Copy rules (enforced by `scripts/ugc-lint.ts`)

An AI presenter is a **host**, not a user. It may describe what a repo does
(verified from the repo), who it is for, and how to start. It may not:

- claim lived experience: "I use…", "I've been using…", "I built…", "my workflow…",
- claim outcomes: income, revenue, health, "10x faster", "guaranteed", "100%",
- present AI-invented UI or numbers as evidence,
- imply endorsement by a real person or company.

Every concrete claim must trace to the repo's facts (the script pipeline already
carries `facts[]`); the lint downgrades a claim only when it appears there, and
still warns you to attribute it on screen.

## 5. The disclosure stack (all four, every time)

1. **On-screen badge** — `remotion/ugc/AiDisclosure.tsx` (`AiDisclosureBadge`,
   persistent; `AiDisclosureIntro`, optional 2.4s card). "AI presenter ·
   fictional".
2. **Platform toggle** — AI-generated/synthetic label enabled at upload on
   TikTok/IG/YouTube.
3. **Caption line** — one plain sentence, e.g. "AI presenter is fictional; the
   repo facts are real." (lint warns if missing).
4. **Provenance record** — `source.json` next to the render:
   `{schema, createdAt, format, actor{id,version,fictional}, generation{tool,
   model,seed,promptVersion}, voice{kind,consented}, disclosures, scriptHash}`.
   Sign with C2PA when the delivery path supports it.

## 6. Pipeline placement

```
research → script (persona: ugc) → ugc-lint gate ── blocked? → rewrite
                                        │ pass
                                        ▼
                         identity-locked generation (reference + seed)
                                        │
                         provenance record + disclosure overlay
                                        │
                     Remotion render → human QC → platform label → publish
```

- **Gate:** `npx tsx scripts/ugc-lint.ts --file <script.json> --out <source.json>`
  exits non-zero on blockers, so a pipeline step can refuse to generate.
- **QC checklist:** disclosed on screen, platform label on, no first-person
  claims, wardrobe matches spec, real UI composited, provenance file present.
- **Storage:** keep `source.json` beside the video in Drive; it is the audit
  trail if a complaint arrives.

## 7. Channel strategy

- **Burner accounts first.** Mira runs there for 2–4 weeks with disclosure and
  real-UI compositing; measure retention and comment sentiment before touching
  the main brand.
- **Main channel stays v1** (no AI faces) until a v2 style contract is agreed.
  The pixel mascot is the zero-risk alternative and already renders.
- If v2 lands, the main-channel rule becomes: real creator **or** disclosed
  fictional AI host; never an undisclosed synthetic face; never a synthetic
  testimonial.

## 8. Incident response

- Complaint of likeness/resemblance → pull the video everywhere, retire the
  actor version, regenerate from a new reference, log the incident.
- Platform label removal/restriction → unpublish, re-upload with correct labels,
  add the badge if missing.
- Provenance gap on an already-published video → do not "fix" the video; pull,
  re-run the gate, re-publish with a new record.

## 9. Implementation shipped

- `src/server/video/ugc-policy.ts` — `lintUgcContent()`, `buildProvenanceRecord()`, `hashScript()`.
- `scripts/ugc-lint.ts` — CLI gate + provenance writer.
- `remotion/ugc/AiDisclosure.tsx` — persistent badge + intro disclosure card.
- `tests/unit/ugc-policy.test.ts` — first-person, outcome, consent, identity and disclosure rules.
- `marketing/style-contracts/ai-ugc.v1.md` — the format contract this policy enforces.
