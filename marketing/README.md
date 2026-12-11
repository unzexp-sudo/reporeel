# Marketing department

Six agents that turn GitHub momentum into short-form video, tested on cheap
accounts before the main brand pays for it, filed in Google Drive with a
reference number, and reported to you hourly on Telegram.

Runtime lives beside the rest of RepoReel (`src/server/jobs`, `worker/`); this
directory is the operating manual, the style contract and the artifacts.

## The daily loop

```
07:00  research      → 10-repo shortlist (filters + exclusion rules)
07:15  telegram      → you reply "2 5 9"  (2–4 picks)
07:20  scripts       → 2–4 formats per pick
       video         → render → lint → Drive upload (ref number assigned)
       telegram      → one review card per video: approve / reject / re-hook
       posting       → approved videos queued; you post or API publishes later
hourly  metrics      → Telegram digest + sheet rows
```

Ten in, two to four out, four to sixteen videos a day. Eight unpicked repos
carry over; tomorrow's ten is those eight plus the two highest-scoring new
candidates.

## Reference numbers

Every video gets one at Drive upload, and it never changes:

```
RR-20261211-03-B
│  │        │  └─ format: A=UGC, B=animated infomercial, C=15s hook cut, D=60s extended
│  │        └──── video number within the day (01–16)
│  └───────────── date of manufacture
└──────────────── channel: RR = RepoReel main, RB = burner experiment
```

The ref is the only key used across Drive, Sheets, Telegram and the database.
Being able to say "RR-20261211-03-B underperformed" without opening a folder is
the whole point.

## Google Drive

```
RepoReel/
└── 2026-12-11/
    └── RR-20261211-03-B/
        ├── video.mp4       1080×1920, the deliverable
        ├── poster.jpg      cover frame
        ├── captions.srt    burned-in captions, editable
        ├── script.md       VO, hooks, shot list
        └── source.json     repo, stars, forks, facts used, model + prompt version
```

Upload happens **before** review, not after. A rejected video stays in Drive as
part of the audit trail; nothing is ever deleted.

## Google Sheets

Two tabs in one spreadsheet.

**`Index`** — one row per video, the thing you actually read:

| Ref | Date | Repo | GitHub | Summary | ★ | Forks | Format | Duration | Drive | Platform URL | Status | Views 24h | Views 72h | Saves | 3s ret. | Follows |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

**`Metrics`** — time series, one row per capture, so performance over time is a
pivot away and not a re-scrape:

| Ref | Captured at | Platform | Views | 3s views | Avg watch s | Saves | Shares | Follows | Clicks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

Writes are idempotent: the sheet is a projection of the database, keyed on `Ref`,
so a re-run updates rows instead of duplicating them.

## The six agents

| Agent | Input | Output | State |
| --- | --- | --- | --- |
| **Research** | GitHub API, coverage history, exclusion rules | 10 shortlist, ranked and filtered | Working |
| **Script writer** | selected repo + README facts + style contract | 2–4 formats, 30–60s, UGC + animated | Working (20 scripts) |
| **Video** | script + style contract | linted MP4 + poster + ref | Blocked: ElevenLabs key |
| **Posting** | approved render | queued package, approval trail | Blocked: handles |
| **Website** | winners | RepoReel video + revalidated routes | Design |
| **Metrics** | platform APIs, `events` | hourly digest + sheet rows | Blocked: Telegram |

## Hermes as the operator

`NousResearch/hermes-agent` (269k ★) owns the parts I would otherwise rebuild:
Telegram gateway, cron scheduler, conversation memory, subagent delegation.

- **Hermes decides and talks.** "Shortlist for tomorrow", "what happened
  yesterday", "re-render 03-B with a faster hook".
- **Our CLI does and records.** `rr shortlist | rr render | rr upload | rr post |
  rr metrics`. Every command validates the state transition and writes the row.
- Hermes never calls Drive, Telegram-publish or platform APIs directly. It calls
  the CLI, which is idempotent and refuses illegal transitions.

Why the split: a self-improving agent is excellent at judgement and bad at
guarantees. Rendering the same script twice must produce the same frame; a video
must never be uploaded twice; a post must never go out without an approval row.
Those are invariants, not prompts.

```bash
# on a $5 VPS so cron runs while your laptop is shut
hermes --gateway            # telegram + scheduler
hermes skill add marketing  # the six prompts in agents/prompts.md
```

## Exclusion rules (research agent, hard filter)

Stars ≥ 1,000 · forks ≥ 10 · pushed within 14 days · not archived, and:

| Excluded | Examples |
| --- | --- |
| Agent products and CLI harnesses | Claude Code, Codex, hermes-agent, orca, codewhale, ruflo |
| Subscription pooling and proxies | magpie, OmniRoute, free-claude-code |
| Aggregator lists | awesome-*, "3000+ skills" repos |
| Clones and mirrors | claude-code-best, claude-code-sourcemap |

What survives is the useful layer: skills, MCP servers, memory and context
engineering, code knowledge graphs, guardrails, domain capabilities — the repos
that make Claude or Codex better at one specific job.

## Data model

Reuses `repos`, `videos`, `events`, `repo_stats_daily`, `star_snapshots`.
New tables:

| Table | Purpose |
| --- | --- |
| `marketing_channels` | slug, handles, style version, baseline |
| `marketing_shortlists` | date, candidate repo + rank + score, carried-forward flag |
| `marketing_selections` | shortlist date, chosen repo ids, telegram message id, picked_at |
| `marketing_scripts` | ref, persona, hook variants, duration, body, caption, facts, prompt version |
| `marketing_renders` | ref, style version, drives keys, lint result, cost |
| `marketing_assets` | ref → Drive file ids, sheet row, status |
| `marketing_publications` | ref, channel, handle, approved/posted timestamps, external id |
| `marketing_metrics` | ref, captured_at, platform, the numbers |

State transitions are enforced in SQL, not by convention:

```
script:  draft ─▶ reviewed ─▶ approved
render:  queued ─▶ rendered ─▶ lint_passed | lint_failed
asset:   uploaded ─▶ review_pending ─▶ approved | rejected
post:    queued ─▶ awaiting_approval ─▶ approved ─▶ posted ─▶ measured
```

## Consistency

- `style-contracts/main-channel.v1.md` is immutable once a render references it.
- Fonts, logo and LUT pinned by content hash.
- Every script carries `model` and `prompt_version`.
- Lint gate is final: a render that fails never reaches Drive or a human.

## Runtime: the approval pipeline

The flow you asked for is wired into the admin panel, not just this folder.

1. **Approve a repo** in `/admin/queue`. That is the trigger — approval also puts
   the repo in the public catalog, and starts the content pipeline for it.
2. **Script is generated** by a queued job (`pipeline.script`) and lands in
   `/admin/pipeline` for your review.
3. **Approve the script** (or request changes with a comment, which regenerates
   it with that note attached).
4. **Video renders** by a queued job (`pipeline.render`) through the `ScriptReel`
   Remotion composition — one composition for every script, which is what keeps
   the channel consistent.
5. **Approve the video**, which publishes it to the site through the same
   `publishVideoTransaction` path the manual upload uses, with the hook as the
   title and the pipeline's caption for social copy.

Jobs run on the **worker service**. If the worker is not running, items sit in
`Script review` / `Video rendering` and the Jobs page shows the backlog. That is
the first place to look when a step seems stuck.

Drop the channel's script format into `marketing/formats/current.md`. It is read
on every generation, so the next script follows it with no deploy.

## Roadmap

| Phase | Scope | Blocked on |
| --- | --- | --- |
| **A** | Research, scripts, style contract, lint gate, this manual | Nothing — done |
| **B** | Remotion renderer, ElevenLabs VO, Drive upload + ref assignment | `ELEVENLABS_API_KEY`, Google credentials |
| **C** | Hermes gateway, shortlist + review cards, Sheets writer | VPS, Telegram bot, Google credentials |
| **D** | Metrics collectors, hourly digest, sheet time series | platform access |
| **E** | Website agent: winners into catalog, ISR revalidate | B + C |
| **F** | Native posting APIs | app review per platform |

## Environment additions

```bash
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID_MAIN=
GOOGLE_SERVICE_ACCOUNT_JSON=   # base64 JSON, shared into the Drive folder + Sheet
GOOGLE_SHEET_ID=
GOOGLE_DRIVE_FOLDER_ID=
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
MARKETING_DAILY_BUDGET_USD=25
```

## Guardrails

- No post without an approval row in `marketing_publications`.
- No Drive upload without a passing lint result.
- Every asset has a ref before it can be reviewed, posted or measured.
- Per-day spend cap across LLM, TTS and render; jobs fail closed.
- No invented statistics: every number in a script maps to a README line or the
  GitHub API, recorded in `source.json`.
- Kill switch: `marketing_channels.active = false` stops research, render and
  queue for that channel without touching the worker.
