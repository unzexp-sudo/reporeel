# RepoReel

Short vertical videos that explain open-source AI projects, so non-developers
can pick one and start using it. This repository implements Phase 1 of the build
specification (`RepoReel — Build Specification (Phase 1).md`).

## Stack

Next.js 16 (App Router, classic ISR) · React 19 · TypeScript strict · Tailwind
CSS 4 · Radix/shadcn-style UI · Drizzle ORM + Postgres · Better Auth (Google and
GitHub OAuth) · pg-boss worker · S3-compatible storage · DeepSeek for AI
classification and drafting.

## Local development (no Docker required)

```bash
npm install
npm run db:local          # embedded Postgres on 127.0.0.1:5433 (terminal 1)
npm run db:migrate        # drizzle migrations
npx tsx scripts/db-extras.ts   # triggers, partial/GIN indexes, extensions
npm run db:seed           # taxonomy, settings and 24 fixture repos with videos
npm run dev               # web on http://localhost:3000 (terminal 2)
npm run worker            # pg-boss worker (terminal 3)
```

With Docker available, `docker compose up -d` starts Postgres, Redis and MinIO
instead of `npm run db:local`; set `S3_LOCAL_STUB=false` to use MinIO.

Media in development is written to `.local-media/` and served through
`/api/media/*`. Redis is optional locally (in-process fallback); production
requires it.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

## Testing

- **Unit** (`tests/unit/`): cursor encoding/tamper handling, GitHub URL and
  `owner/repo` parsing, the full permission matrix, validators, admin TOTP
  crypto, and skip-if-absent contracts for scoring, trending, README feature
  detection and guest-favorites merge.
- **Integration** (`tests/integration/`, real Postgres): keyset pagination
  without duplicates or gaps, the append-only `audit_log` trigger, and
  account-deletion cascades. Tests create their own rows and clean up.
- **End-to-end** (`tests/e2e/`, Playwright on port 3100): smoke checks, security
  headers and axe accessibility scans.

CI runs the whole suite (`.github/workflows/ci.yml`): install, typecheck, lint,
unit + integration against Postgres 16 and Redis, build, and a separate
Playwright job.

## Docs

- `docs/SETUP.md` — human setup checklist (OAuth apps, Railway, buckets, admins)
- `docs/DECISIONS.md` — every ambiguity resolved, one line each
- `docs/RUNBOOK.md` — restore, rotate, recover
- `docs/PLAN.md` — milestone map and file ownership
