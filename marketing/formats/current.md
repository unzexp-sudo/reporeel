<!-- Live pipeline format: a copy of marketing/formats/hyper-ugc.v1.md.
     Change that versioned file first, then copy it here. -->

# Script format — hyper-UGC ad (v1)

The format of the 45s reference ad: a disclosed AI host, loss-aversion hook, a
three-step demo, one visual payoff and a withholding CTA. Renders at 30-40s,
1080x1920 (720p source), 24-30 fps.

## Shape (35s default, 80-100 spoken words)

| Beat | Time | Job | On-screen text |
| --- | --- | --- | --- |
| 1. Hook | 0.0-3.0 | Loss or fear, second person, one specific number. Never the repo name. | the number (2 WEEKS, $3,000) |
| 2. Problem | 3.0-7.0 | The concrete failure everyone recognises, one sentence. | 2 words max (NO MAP) |
| 3. Reveal | 7.0-10.0 | 'A new open-source tool just dropped.' Name the job, not the repo. | job verb (IT DRAWS) |
| 4. Step 1 | 10.0-14.0 | Imperative demo step. On-screen 1. | 1. POINT |
| 5. Step 2 | 14.0-18.0 | Second step, visible action. | 2. TRACE |
| 6. Step 3 | 18.0-22.0 | Third step that pays off the hook. | 3. CLICK |
| 7. Reaction + payoff | 22.0-25.0 | One exclamation and the result. | the result (ONE MAP) |
| 8. Withholding CTA | 25.0-33.0 | 'Want the name? Not here. Find it on RepoReel. Link in bio.' | REPOREEL |
| 9. End card | 33.0-35.0 | Logo on ink, no VO. | — |

## Copy rules

- Second person (you/your), short sentences, present tense. No first-person
  lived experience (I use/used/built) — the presenter is an AI host.
- One concrete number per script, taken from the repo facts.
- The repo name is withheld until the end card; tease the outcome instead.
- No outcome, income or health promises; no 'guaranteed', '100%', '10x faster'.
- Every claim must trace to the repo; no invented benchmarks.
- Three hook variants, each at most 9 words, none starting with the repo name.
- 80-100 words for 30-40s; pace 2.4-2.7 words per second.

## On-screen text

- At most 4 words per beat, all caps, one size; numbers are the biggest thing
  on screen.
- Numbered steps always show the digit: 1., 2., 3.
- No paragraph text, no lower thirds, no captions burned in (platform captions
  are added at upload).
- End card: RepoReel wordmark only.

## Shot grammar

- ai_host: close-up / medium of the presenter, phone front-camera look, cuts
  on the sentence. 2-4s per shot, generated once per beat and reused with a
  different crop for the problem beat.
- screen: real captures of the repo page / README / terminal inside a phone or
  laptop mock. Never AI-generated UI or text.
- payoff: the result, biggest visual of the video; result still with a slow
  push.
- motion: snap cuts (120-180ms), no decorative transitions except a 100ms
  flash on the numbered steps.

## Audio

- Continuous energetic bed (licensed music), ducked under the VO.
- VO: one voice, 150-165 wpm, close-mic phone quality.
- Two SFX only: a gasp/snap on the payoff, a soft whoosh on the CTA.
- Loudness -14 LUFS integrated, true peak at or below -1 dBTP.

## Compliance (see docs/AI-UGC-POLICY.md)

- Disclosed fictional AI presenter: persistent 'AI presenter · fictional' badge,
  platform AI label, caption line, provenance source.json.
- Screen inserts are real; no AI-generated evidence.
- Every fact listed in Facts used and traceable to the README.

## Caption

First 125 characters must land alone. Then one sentence of context plus the AI
disclosure. 3-5 hashtags, no # in the field itself.

## Example skeleton

> Hook: You are about to spend two weeks reading imports.
> Problem: The docs are stale. The diagram never existed.
> Reveal: A new open-source tool just dropped. It reads your repo and draws it.
> Steps: One: point your agent at the folder. Two: it traces every file and
> request. Three: click billing and see what actually touches it.
> Reaction: No way. Every file, one readable map.
> CTA: Want the name? Not here. Find it on RepoReel. Link in bio.
