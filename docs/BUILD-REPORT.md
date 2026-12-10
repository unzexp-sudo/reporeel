# RepoReel Phase 1 — build report

Date: 2026-12-10 · Builders: DeepSeek V4 Pro orchestrators + DeepSeek Flash workers, coordinated by the lead agent.
Specification: `RepoReel — Build Specification (Phase 1).md` (v1.0).

## 1. What is built

| Milestone | Status | Evidence |
| --- | --- | --- |
| **M0 Scaffold** | Done | Next.js 16.5 + React 19 + TS strict + Tailwind 4, design tokens with light/dark + no-flash theme, brand config, env validation, Drizzle schema + migrations + triggers, docker-compose + both Dockerfiles, CI, docs skeletons. `npm run dev` / `npm run worker` boot. |
| **M1 Auth & profiles** | Done (session layer verified end to end; live OAuth needs keys) | Better Auth with Google + GitHub providers, `auth_*` tables, profile creation hook, account linking rules, admin bootstrap by email/invite, LoginDialog, return-to-intent replay, guest-favourite merge, settings (profile, connected accounts, export, delete), guards, test-auth route. Verified: fixture session → `/api/me` → favourites round trip. |
| **M2 Public catalog** | Done | Home (hero search, trending/new/staff-picks/collections/categories rails), Explore (4 tabs, 9 filters, sorts, keyset pagination + Load more, URL-shareable, mobile filter sheet), Feed (scroll-snap, mute persistence, keyboard), repo page 3 states + reserved-slug `/r/` escape + alias redirects, search, goal/category/collection pages, public API (`/api/repos`, `/api/repos/{owner}/{repo}`, `/api/feed`, `/api/search/suggest`, `/api/taxonomy`), OG image routes, sitemap + video sitemap, robots. |
| **M3 Community** | Done | Favourites (guest + signed + merge), lists (50 × 200, reorder, public), 1080×1920 "Your AI stack" story image, watermarked download redirect, embed page, profile pages, request page with upvotes and dedupe→upvote, reports, analytics events API, account export/delete limits. |
| **M4 Admin core** | Done | `/admin` (16 screens) behind capability matrix + mandatory TOTP (enrol QR, recovery codes, unlock, 10-minute step-up, 5-attempt lockout), audit log on every mutation (append-only trigger), repo queue with shortcuts and bulk actions, repo editor, video upload → `media.process` → publish/schedule/rollback, collections and homepage editors, requests/reports/users, jobs monitor, settings/taxonomy/flags/alerts, team + invites, dashboard with charts and health strip. Verified with a real TOTP code: enrol → confirm → shell renders → dashboard/queue/repos/jobs/audit 200; settings requires step-up (403 → 200 after fresh code); non-admin gets 404. |
| **M5 Discovery & ops** | Done (live API calls need tokens) | Fixture seed (24 published repos, 24 videos with real ffmpeg renditions, posters, snapshots, stats), media pipeline (probe/validate → play_720/play_480/preview/poster/poster_sm/watermarked download), publish transaction + revalidation, GitHub ingestion (throttled search, curated lists, 25-repo GraphQL enrichment, hard filters, aliases), DeepSeek classification (Zod output, retry-once, hostile-README guard, scoring formula, `ai_usage` + daily budget), all 18 pg-boss jobs registered with schedules, alerts digest, backup job, internal revalidate route. |
| **M6 Hardening & launch** | Mostly done | Security headers + CSP, rate limits, robots/sitemap/noindex rules, axe accessibility fixed, performance tokens, setup/runbook/decisions docs, CI workflow, Playwright smoke + a11y + flows. Remaining: real-media Lighthouse run, load test, backup restore rehearsal (needs Railway). |

## 2. Verification (final run)

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | 0 errors |
| `npx eslint .` | 0 errors, 8 warnings (unused vars in scripts/services) |
| `npx vitest run` | 112/112 passed, 14 files (unit + integration against local Postgres) |
| `npx next build` | success; 15 prerendered routes, all others dynamic |
| Playwright (`PW_CHANNEL=chrome npx playwright test`) | 14 passed, 0 failed, 3 gated skips |
| Production smoke (`next start`): public routes | all 200 (`/`, `/explore` + filter URLs, `/feed`, `/search`, `/openai/whisper`, `/r/`, `/goal/`, `/category/`, `/collections`, `/saved`, `/settings` redirect, `/request`, `/about`, `/legal/*`, `/sitemap.xml`, `/robots.txt`) |
| Admin gating | `/admin`, `/api/admin/*` → 404 anonymous; full access for a TOTP-verified owner |
| Media | poster webp 200, play_720.mp4 200 (~830 KB), OG PNG 200 (1200×630), preview <700 KB |
| Seed | 24 published repos · 24 current videos · 12 categories · 16 goals · 3 collections · 4 settings · 720 star snapshots |
| Accessibility (axe WCAG 2.1 AA) | 0 serious/critical violations on Home, Explore, Feed, admin queue |

## 3. Known gaps and risks

1. **Live OAuth not exercised** — no Google/GitHub client credentials in this environment. Session, profile, linking and admin bootstrap logic are verified through the test-auth route; the provider handshake needs the setup checklist.
2. **Live GitHub ingestion and DeepSeek calls not exercised** — no `GITHUB_API_TOKEN` / `DEEPSEEK_API_KEY`. Throttling, backoff, Zod schema and budget guard are unit-tested; run `ingest.run` once with real tokens before launch.
3. **Redis absent locally** — in-process fallback (kept on `globalThis`) for rate limits and MFA flags. Railway must provide Redis; `/api/ready` verifies it.
4. **S3 path unused locally** — media uses the local storage stub. The presigned path is type-checked and the fixed-`signingDate` fallback is implemented but not exercised against Railway Buckets.
5. **Backups are a no-op locally** (no `pg_dump` binary); the worker image installs `postgresql-client`. Restore rehearsal is pending.
6. **Home is dynamic, not ISR 600** — it reads per-user saved state. Converting it needs partial prerendering (Cache Components) in a follow-up.
7. **Two publish paths** — admin immediate publish has an inline transaction; the ops `publishVideo` service also exists. Converge them in the next pass.
8. **Small admin polish items** — AI-regenerate diff preview and `/admin/users/[id]` detail page not built; global admin search is minimal.
9. **Lighthouse with real media and the 50 rps load test** still need a Railway deployment.
10. **`next start` warns about `output: standalone`** — for a local production check use `node .next/standalone/server.js` after copying `.next/static`; Railway uses the Dockerfile path.

## 4. Deployment (Railway)

See **`docs/RAILWAY.md`** for the full guide. Short version:

- web: `Dockerfile.web` (or Nixpacks), **target port 8080**, healthcheck `/api/health`,
  pre-deploy `npm run db:migrate:runtime`, one replica.
- worker: `Dockerfile.worker` (ffmpeg + postgresql-client), no domain.
- `npm start` runs `scripts/start.mjs`, which binds `0.0.0.0:8080` and starts the
  standalone server; the build copies `.next/static` and `public` next to it.
- `/api/ready` names every failing production check (DB, Redis, storage stub,
  auth secret, TOTP key). Set `S3_LOCAL_STUB=false` in production.

The Railway "Not Found — the train has not arrived at the station" page is the
proxy's response when nothing is listening on the target port; check that the
deploy logs contain `[start] RepoReel web on 0.0.0.0:8080`.

## 4. Running it

```bash
npm install
npm run db:local                    # embedded Postgres on 127.0.0.1:5433
npm run db:migrate && npx tsx scripts/db-extras.ts
npm run db:seed
npm run dev                         # http://localhost:3000
npm run worker                      # pg-boss worker (separate terminal)

npm run typecheck && npm run lint && npm test && npm run build
PW_CHANNEL=chrome npx playwright test     # uses installed Chrome when the Playwright browser download is blocked
```

Admin: set `ADMIN_BOOTSTRAP_OWNERS` in `.env.local`, sign in, then enrol TOTP at `/admin`. Break-glass:
`npx tsx scripts/bootstrap-owner.ts <email>` and `npx tsx scripts/reset-totp.ts <email>`.

## 5. Suggested next steps

1. Fill real OAuth + GitHub + DeepSeek keys; run one `ingest.run` and triage ~50 candidates.
2. Deploy to Railway (web + worker + Postgres + Redis + two Buckets), point `NEXT_PUBLIC_SITE_URL`/`BETTER_AUTH_URL` at the domain, confirm presigned URLs with a fixed `signingDate`.
3. Rehearse a backup restore and a rendition regeneration from originals.
4. Produce the first 100 videos, bulk import, choose poster frames, schedule ~5/day.
5. Then Lighthouse + load test on real media, and converge the publish seam.