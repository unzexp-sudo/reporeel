# HappyWan in the RepoReel video pipeline

How to use Alibaba Cloud Model Studio's **HappyWan** video model to make the
daily video loop faster and more varied **without** blowing the per-video budget.
Everything here was checked against the official docs on 2026-12-11.

Primary source: https://www.alibabacloud.com/help/en/model-studio/happywan

## 1. The short version

**Do not generate whole videos with HappyWan.** At list prices a 30s 720P clip
costs **$3.00** (standard) or **$4.20** (prime); 16 videos a day would be
**$1,440–2,000/month** and the model is worst exactly where this channel is
strongest — precise UI, real screen recordings, numbers and product claims.

**Use HappyWan as an ambient-plate factory plus an optional hero shot:**

- Generate a **library of 12 reusable 5s ambient plates once** (≈ **$6** with
  standard, **$8.40** with prime at 720P) and composite them behind the existing
  kinetic type in Remotion with slow zooms and crops.
- Optionally generate **one unique 5s hero plate per video** from the repo's own
  poster/screenshot (image-to-video, no input-video seconds billed):
  **$0.50/video** standard, **$0.70/video** prime at 720P.
- Everything that must be factually exact (text, numbers, README snippets, UI)
  stays with Remotion and Blender, which cost $0 in inference.

At 16 videos/day that is **≈ $0–11/day**, i.e. **under $350/month**, with the
library amortised to near zero.

## 2. What HappyWan actually is

All-in-one reference video model, standard `happywan` and faster
`happywan-prime` (same capabilities, faster dispatch).

| Property | Value |
| --- | --- |
| Modes | text-to-video, image-to-video (first/last/both frames), reference-to-video, video edit, video extension |
| Output | 480P / 720P / 1080P, **9:16 supported**, 2–45s, **24 fps**, MP4 or MOV |
| Inputs | up to 70 references (50 images, 10 videos, 10 audio), native audio toggle |
| API | **async only**: create task → poll `GET /api/v1/tasks/{task_id}`; output URL valid 24h |
| Endpoint | **workspace host** `https://{WorkspaceId}.{region}.maas.aliyuncs.com` — the shared `dashscope.aliyuncs.com` host does **not** serve HappyWan |
| Key | `DASHSCOPE_API_KEY` (or `HAPPYWAN_API_KEY`); model, endpoint and key must be the **same region** |
| Latency (launch-day, measured) | prime: 480P/2s ≈ 38s, 720P/5s ≈ 73–146s; standard: 720P/5s ≈ 177–360s, occasionally queued 12 min |
| Batch API | none — parallel tasks only, limited by the console rate limits |

### List prices (USD per output second, Singapore / international)

| Resolution | `happywan` | `happywan-prime` |
| --- | --- | --- |
| 480P (480×854) | $0.05 | $0.068 |
| 720P (720×1280) | $0.10 | $0.14 |
| 1080P (1080×1920) | $0.20 | $0.28 |

- Billed per **output video second**; when a `reference_video` is supplied its
  seconds are billed too — standard at 100% of the rate, **prime at 60%**.
- Native audio is the same price, so always turn it off (we add ElevenLabs VO).
- Reference images and audio clips add no per-second charge.
- Other regions (Tokyo/Frankfurt/Virginia/HK/Beijing) are ~17% cheaper on the
  standard tier; Singapore is the best latency for this team.

## 3. Fit against Blender and Remotion

| Layer | What it is for | Inference cost | Use HappyWan? |
| --- | --- | --- | --- |
| Blender | the pixel mascot, the room, 3D beats — deterministic, authored once | $0 | No |
| Remotion | kinetic type, numbers, charts, captions, CTA, timing — exact and cheap | $0 | No |
| Screen recordings | real UI proof, README snippets — must stay truthful | $0 | **No** — generative models garble text |
| Ambient background | slow haze, embers, dust, bokeh, light sweeps behind the type | $0.05–0.14/s | **Yes** — this is the win |
| Hero shot | one cinematic beat per video (repo poster animated by I2V) | $0.05–0.14/s | Optional |

HappyWan replaces **authoring time** (hours of new Blender scenes per video for
a few seconds of background), not render time. That is the speed-up.

## 4. The style contract conflict (read this first)

`marketing/style-contracts/main-channel.v1.md` currently says:

> "No stock footage, no AI faces. Screen recordings, UI motion and kinetic type
> only. A face is a real creator on camera, never generated."

Generative ambient plates are technically outside that rule. Recommended **v2
amendment** (narrow, keeps the intent):

> Generative **ambient plates** are allowed as a background texture behind type
> or screen recordings when all of the following hold: abstract only (no people,
> faces, hands, text, logos or UI), drawn from the approved plate library, and
> never presented as product footage. Screen recordings, UI motion and every
> factual claim remain real. AI faces stay banned.

If the team does not want to amend the contract, keep HappyWan for burner
accounts, thumbnails and internal mocks only — do not ship it on the main
channel.

## 5. Cost model at the current cadence (16 videos/day, 1080×1920 master)

| Scenario | Per video | Per day | Per month | 1,000 videos |
| --- | --- | --- | --- | --- |
| A. Kinetic type only (today) | $0 | $0 | $0 | $0 |
| B. + shared plate library (12×5s 720P, one-off $6–8.40) | $0 | $0 | ~$0 | ~$8 once |
| C. B + one unique 5s hero shot 720P (std / prime) | $0.50 / $0.70 | $8 / $11.20 | $240 / $336 | $506 |
| D. C with two hero shots 720P | $1.00 / $1.40 | $16 / $22 | $480 / $672 | $1,006 |
| E. Fully AI 30s, 720P | $3.00 / $4.20 | $48 / $67 | $1,440 / $2,016 | $3,006 |
| F. Fully AI 45s, 1080P | $9.00 / $12.60 | $144 / $202 | $4,300 / $6,050 | $9,000 |

Pick **C** for launch: a visible quality jump for ~$240–336/month. Hero shots
can be limited to the repos with the highest predicted reach.

### Cost traps (each of these has bitten teams)

1. **Default resolution is 1080P** and **default duration is auto (-1)**. Always
   pass `resolution: "720P"` and an explicit `duration` — otherwise a lazy
   request is 2× the price and can run to 45s.
2. **Video edit / extension bills input video seconds.** For a 30s source that is
   30 × $0.10 = **$3.00 extra** before the output. Not economical here, and it
   corrupts UI text anyway.
3. **Prime is 1.4× the standard rate.** Use prime while iterating and for
   same-day hero shots; use standard for overnight library batches.
4. **24 fps output** in a 30 fps timeline: Remotion plays it fine; conform with
   `fps=30` during the ffmpeg loop step if you need exact frame mapping.
5. **Output URL expires in 24h** — download immediately into storage.

## 6. Architecture

```
repo data ── DeepSeek script (exists) ──┐
                                       ├─ Remotion ScriptReel ── mp4 ── media.process ── publish
Blender mascot/room (exists) ──────────┤        ▲
                                       │        │ background + optional hero shot
HappyWan plate library (one-off) ──────┘        │
per-video hero shot (optional, I2V) ────────────┘
```

Three rules that keep it fast and cheap:

1. **Library first.** Plates live in `.local-media/remotion/ai-broll/` (repo
   `--out` default) and are picked deterministically per repo
   (`hash(repoSlug) % plates.length`), so most videos trigger **zero** AI calls
   and there is no wait in the daily loop.
2. **Loop once, reuse forever.** `--loop-to 30` builds a seamless
   forward+reverse loop and extends it to 30s with ffmpeg, so a 5s plate fills a
   30s background at no extra cost.
3. **Per-video hero shots are a tuned tap, not a default.** Turn it on for the
   top 2–4 repos of the day using their own poster as `first_frame` (I2V bills
   output seconds only).

### Integration points in this repo

| Step | Where |
| --- | --- |
| Generate the plate library | `scripts/video-ai-broll.ts` (new) + `marketing/video/ai-broll.plan.json` (new) |
| Render composition | `remotion/pipeline/ScriptReel.tsx` — render a looping `<OffthreadVideo muted>` behind the type, with the existing ink overlay; pass `plate` through `renderScriptReel()` props in `src/server/media/reel.ts` |
| Pipeline stage | `content_pipeline` already has `video_pending` → render; add plate selection inside `runVideoRender()` (`src/server/services/admin/pipeline.ts`), no new stage required for library-only mode |
| Cost guard | `recordVideoUsage()` (writes to `ai_usage`, so the existing `AI_DAILY_BUDGET_USD` guard covers video) + `--max-cost` on the CLI + manifest |
| Production assets | worker render needs the library: upload plates to the media bucket under `ai-broll/` and cache-download into `.local-media/remotion/ai-broll` before render (worker image does not contain them) |

## 7. Using the generator (shipped with this doc)

Set the variables (Model Studio console → Workspace ID + API key):

```bash
# .env.local
HAPPYWAN_API_KEY=sk-...            # or DASHSCOPE_API_KEY
HAPPYWAN_WORKSPACE_ID=ws-...       # required: workspace-specific host
HAPPYWAN_REGION=ap-southeast-1     # Singapore
HAPPYWAN_MODEL=happywan-prime      # fast; use "happywan" for cheap overnight batches
HAPPYWAN_RESOLUTION=720P
```

Dry run (no key needed — prints request bodies and the exact cost):

```bash
npx tsx scripts/video-ai-broll.ts --plan marketing/video/ai-broll.plan.json --dry-run
```

Generate the library (12 plates × 5s, ≈ $8.40 on prime / $6.00 standard):

```bash
npx tsx scripts/video-ai-broll.ts --plan marketing/video/ai-broll.plan.json \
  --concurrency 2 --max-cost 15 --record-usage
# writes .local-media/remotion/ai-broll/{id}.mp4, {id}.loop.mp4 and manifest.json
```

Try one plate first: `--limit 1 --force`. Everything is resumable: existing
plates are skipped unless `--force`.

## 8. Rollout plan

1. **Week 0 — contract + dry run.** Amend the style contract to v2 (§4), run the
   dry run, generate **3 plates** (`--limit 3`, ≈ $2). Eyeball them for text/
   faces/artefacts.
2. **Week 1 — library compositing.** Generate the full 12-plate library, wire it
   behind `ScriptReel` with deterministic selection, ship 10 videos and compare
   retention vs. the typography-only baseline. Cost ≈ $8 one-off.
3. **Week 2 — hero shots for the top repos.** Add I2V hero shots for the 2–4
   highest-potential repos per day (`$1–3/day`), measure whether the hook holds.
4. **Month 2 — burners + more AI.** Burner accounts can test heavier AI looks
   (more plates, AI-cut hooks) without touching the main style contract.

Do **not** move to fully generated videos: cost scales linearly with every
second while quality on the exact things this channel sells (real UI, real
numbers) gets worse.

## 9. API appendix (verified)

```http
POST https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis
Authorization: Bearer $DASHSCOPE_API_KEY
Content-Type: application/json
X-DashScope-Async: enable

{
  "model": "happywan-prime",
  "input": {
    "prompt": "slow violet haze drifting over a near-black studio floor, no text, 9:16",
    "media": [{ "type": "first_frame", "url": "https://.../poster.webp" }]
  },
  "parameters": {
    "reference_task_type": "auto",
    "resolution": "720P",
    "ratio": "9:16",
    "duration": 5,
    "audio": false,
    "output_format": "mp4",
    "watermark": false
  }
}
```

```http
GET https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/{task_id}
Authorization: Bearer $DASHSCOPE_API_KEY
```

Response `output`: `task_status` (PENDING / RUNNING / SUCCEEDED / FAILED /
CANCELED / UNKNOWN), `video_url` (24h), `usage` with
`output_video_duration`, `input_video_duration`, `fps`, `SR`, `ratio`.

Notes baked into the client (`src/server/ai/happywan.ts`):

- retries 429/5xx/network with exponential backoff and honours `Retry-After`;
- never sends `duration: -1` in batch mode, never relies on the 1080P default;
- validates responses with Zod; throws typed `HappyWanError` with code/status;
- downloads atomically to disk; records cost in `ai_usage` (best-effort).

## 10. Guardrails

- One plate library, versioned in `manifest.json` (prompt, model, resolution,
  duration, task id, cost). Never hand-edit generated files.
- `--max-cost` on every run; the daily budget guard also covers video spend.
- Human eyeball pass before a plate enters the library: no text, no faces, no
  logos, no recognisable brands.
- If a plate gets reused more than ~50 times, consider regenerating it at 1080P
  for the hero spots (one-off $1.50 for 5s) rather than upscaling.
- Keep screen recordings, UI motion and all numbers as real artefacts. HappyWan
  is scenery, not evidence.
