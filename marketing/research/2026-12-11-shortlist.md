# Shortlist — 2026-12-11 (for Telegram confirmation)

Ten candidates. You pick **2–4**. The rest carry over to tomorrow's list.

**New filters applied:** stars ≥ 1,000 · forks ≥ 10 · pushed in the last 14 days ·
not archived.

**New exclusion rules (this is the big change):**

| Excluded | Why | Examples |
| --- | --- | --- |
| Agent products / CLI harnesses | We are not reviewing competitors to Claude Code | `claude-code`, `codex`, `hermes-agent`, `orca`, `codewhale`, `ruflo` |
| Subscription pooling / proxies | ToS risk, not a use case | `magpie`, `OmniRoute`, `free-claude-code` |
| Aggregator lists | Nothing happens on screen | `awesome-*`, "3000+ skills" repos |
| Clones and mirrors | Legal and brand risk | `claude-code-best`, `claude-code-sourcemap` |

**Kept:** skills, MCP servers, memory and context, code knowledge graphs,
guardrails, and domain-specific capabilities — repos that make Claude or Codex
better at one specific job.

## The ten

| # | Repo | ★ | Forks | Use case | Why it films well |
| --- | --- | --- | --- | --- | --- |
| 1 | `obra/superpowers` | 335,683 | 29,970 | Methodology | A whole way of working, not a feature — perfect for a before/after |
| 2 | `affaan-m/ECC` | 320,460 | 46,940 | Harness upgrades | Skills, instincts, memory, security gate — four demos in one repo |
| 3 | `multica-ai/andrej-karpathy-skills` | 239,779 | 23,811 | Behaviour tuning | One file changes how your agent thinks; the hook writes itself |
| 4 | `Graphify-Labs/graphify` | 159,249 | 15,342 | Code understanding | Docs, SQL and PDFs become one queryable graph — highly visual |
| 5 | `thedotmack/claude-mem` | 122,417 | 10,696 | Memory | "Your agent forgets everything" is a universal pain |
| 6 | `cloudflare/security-audit-skill` | 83,854 | 5,746 | Security | Verified findings, machine-readable — trust angle |
| 7 | `headroomlabs-ai/headroom` | 81,812 | 6,463 | Token cost | Compresses tool output before the model sees it; 20% fewer tokens |
| 8 | `cathrynlavery/diagram-design` | 81,189 | 5,571 | Visual output | Diagrams are the most screenshot-able output an agent makes |
| 9 | `blader/humanizer` | 78,973 | 6,240 | Writing quality | Removes AI tells — instantly relatable to anyone who posts |
| 10 | `ChromeDevTools/chrome-devtools-mcp` | 63,168 | 5,310 | Browser control | The agent opens a real browser and clicks — strong footage |

**Alternates** (swap in if one of the ten does not excite you):
`mvanhorn/last30days-skill` (82,974 ★, social research) ·
`microsoft/playwright-mcp` (40,855 ★, browser automation) ·
`ahujasid/mcp-for-blender` (38,144 ★, 3D control) ·
`github/github-mcp-server` (35,107 ★, official GitHub MCP).

Already scripted from the previous run: **ECC** and **claude-mem** have UGC +
animated scripts written and linted. Selecting them saves a day.

## What the Telegram message will look like

```
🎬 RepoReel — shortlist for Thu 11 Dec

1. obra/superpowers · 335.7k★ · 30.0k forks
   Skills framework + dev methodology for coding agents.
2. affaan-m/ECC · 320.5k★ · 46.9k forks
   Skills, instincts, memory and a security gate for your harness.
3. multica-ai/andrej-karpathy-skills · 239.8k★ · 23.8k forks
   One CLAUDE.md file that changes how Claude Code behaves.
...
10. ChromeDevTools/chrome-devtools-mcp · 63.2k★ · 5.3k forks
   Gives your agent a real Chrome browser to drive.

Reply with the numbers you want, e.g. "2 5 9" (2–4 picks).
Unpicked repos roll into tomorrow's list.
```

One message, numbered, no buttons — you reply `2 5 9` and the pipeline starts.
Eight unselected carry over; tomorrow's list is those eight plus the two
highest-scoring new candidates.

## Carried over

Repo | First seen | Status
--- | --- | ---
`haydenschmitty/floorplan` | 2026-12-10 | Scripted, not selected — available as an alternate
`shareAI-lab/learn-claude-code` | 2026-12-10 | Dropped: teaches you to rebuild Claude Code, which is the excluded category
`yetone/magpie` | 2026-12-10 | Dropped: subscription pooling, ToS risk
`wangzan101/Mika` | 2026-12-10 | Dropped: it is an agent product
`opensetlabs/openset-llm` | 2026-12-10 | Dropped: inference engine, not a "use Claude better" tool
`miuuyy/codex-chatgpt-web` | 2026-12-10 | Dropped: proxy for a paid plan
`anthropics/claude-code`, `openai/codex` | 2026-12-10 | Dropped: the products themselves
