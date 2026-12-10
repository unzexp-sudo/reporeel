# RepoReel — Setup

Human setup checklist for Phase 1, adapted to DeepSeek (the original spec
named Claude/Anthropic; this build uses DeepSeek — see `docs/DECISIONS.md`).
Every server variable is validated at boot by `src/lib/env.ts`, so a missing
value fails fast with a readable message.

## 1. Prerequisites

- Node.js 22+ (this repo is developed on Node 25) and npm.
- Git. No Docker is required for local development (see the Docker note below).
- `ffmpeg` and `ffprobe` only if you run the media pipeline locally via
  `npm run worker` with real uploads (the bundled fixture videos do not need it).

## 2. Local development (no Docker)

```bash
npm install
cp .env.example .env.local   # then fill in any values you need

# Terminal 1 — embedded Postgres 19 on 127.0.0.1:5433 (data in .pgdata/)
npm run db:local

# One-time schema setup (run after the DB is up)
npm run db:migrate          # drizzle migrations
npx tsx scripts/db-extras.ts # extensions, search/GIN indexes, triggers
npm run db:seed            # taxonomy, settings and 24 fixture repos + videos

# Terminal 2 — web app on http://localhost:3000
npm run dev

# Terminal 3 — pg-boss worker (optional; needed for jobs and media processing)
npm run worker
```

Redis is optional in development: without `REDIS_URL` the app uses an
in-process fallback for rate limiting and admin MFA flags. Media is written
to `.local-media/` and served through `/api/media/*` when `S3_LOCAL_STUB=true`.

### Docker alternative

If you prefer containers, `docker compose up -d` starts Postgres, Redis and
MinIO instead of `npm run db:local`. Then set `S3_LOCAL_STUB=false` and point
`S3_ENDPOINT` at MinIO (`http://127.0.0.1:9000`). The app source is unchanged.

## 3. Provider credentials

### Google OAuth client

1. Create an OAuth 2.0 client in Google Cloud Console (Web application).
2. Authorised redirect URI: `{BETTER_AUTH_URL}/api/auth/callback/google`.
3. Scopes: `openid`, `email`, `profile`. Set `GOOGLE_CLIENT_ID` and
   `GOOGLE_CLIENT_SECRET`.

### GitHub OAuth App (sign-in)

1. Create a GitHub OAuth App (Settings → Developer settings → OAuth Apps).
2. Authorization callback URL: `{BETTER_AUTH_URL}/api/auth/callback/github`.
3. Request only identity and email scopes: `read:user` and `user:email`.
   Never request repository access. Set `GITHUB_CLIENT_ID` and
   `GITHUB_CLIENT_SECRET`.

### Fine-grained GitHub token (ingestion)

Create a fine-grained personal access token with public-repository read
access only and set it as `GITHUB_API_TOKEN`. The worker uses it to enrich
candidate repos; it must not have write or private-repo scopes.

## 4. Railway deployment

Hosting is Railway only: web, worker, Postgres, Redis and two Buckets.
Railway can build with **`Dockerfile.web` / `Dockerfile.worker`** (recommended;
the worker image already includes `ffmpeg` + `postgresql-client`) or with
Nixpacks (`nixpacks.toml` adds the same packages). Full settings, variable list
and troubleshooting live in **`docs/RAILWAY.md`** — read that first.

1. Create a Railway project and add these services:
   - **Postgres** (system of record, also hosts the pg-boss queue).
   - **Redis** (rate limiting, admin MFA flags, short-lived cache).
   - **Bucket** (private, S3-compatible) for media — `S3_BUCKET_MEDIA`.
   - **Bucket** for nightly dumps — `S3_BUCKET_BACKUPS`.
2. Add two services from this GitHub repo:
   - **web** — Dockerfile `Dockerfile.web` (or Nixpacks with start
     `node scripts/start.mjs`), **target port 8080**, health check
     `/api/health`, pre-deploy `npm run db:migrate:runtime`. One replica.
   - **worker** — Dockerfile `Dockerfile.worker` (or Nixpacks with start
     `npm run worker:prod`), no public domain.
   `scripts/start.mjs` binds `0.0.0.0:8080` by default, which is why the
   target port must be 8080. Leave the build command at the default.
3. The build intentionally needs **no database and no secrets**: every route
   that reads Postgres is marked `dynamic = "force-dynamic"`, so `next build`
   succeeds in the build container. Only `NEXT_PUBLIC_SITE_URL` matters at
   build time because it is inlined into client bundles — set it before the
   first build.
4. Wire variables using Railway references:
   - `DATABASE_URL` and `REDIS_URL` from the private-network
     (`*.railway.internal`) URLs, not the public proxy URLs.
   - `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
     from the media bucket's injected variables.
5. Attach the custom domain to **web** and set `NEXT_PUBLIC_SITE_URL` and
   `BETTER_AUTH_URL` to `https://your-domain`.
6. Create `BETTER_AUTH_SECRET` (a long random string, 32+ chars) and
   `ADMIN_TOTP_ENCRYPTION_KEY` (a 32-byte key):
   ```bash
   openssl rand -base64 32
   ```
7. Set `ADMIN_BOOTSTRAP_OWNERS` to a comma-separated list of verified emails
   that become Owner on first sign-in. Sign in once, then enrol TOTP (the
   admin panel shows the QR code on first visit).
8. Add `DEEPSEEK_API_KEY` (AI classification/drafting) and
   `ALERT_WEBHOOK_URL` (a Slack- or Discord-compatible webhook).

The minimum set for a working deploy is `DATABASE_URL`, `BETTER_AUTH_SECRET`,
`NEXT_PUBLIC_SITE_URL` and `BETTER_AUTH_URL`; `/api/ready` stays red until
`REDIS_URL` and the bucket variables are present too.

## 5. Environment variables

| Variable | Purpose |
| --- | --- |
| `NODE_ENV`, `NEXT_PUBLIC_SITE_URL` | Environment and canonical site URL |
| `DATABASE_URL` | Postgres (use the private-network URL on Railway) |
| `REDIS_URL` | Redis (required in production) |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Auth secret and base URL |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth for sign-in |
| `GITHUB_API_TOKEN` | Fine-grained token, public read only, for ingestion |
| `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Bucket variables (Railway references) |
| `S3_BUCKET_MEDIA`, `S3_BUCKET_BACKUPS` | Bucket names |
| `DEEPSEEK_API_KEY` | AI classification and drafting |
| `DEEPSEEK_BASE_URL` | DeepSeek API base (default `https://api.deepseek.com`) |
| `DEEPSEEK_MODEL_FAST`, `DEEPSEEK_MODEL_WRITER` | Default `deepseek-chat` / `deepseek-reasoner` |
| `AI_DAILY_BUDGET_USD` | Default 5; AI jobs pause when exceeded |
| `ADMIN_BOOTSTRAP_OWNERS` | Emails that become Owner on first sign-in |
| `ADMIN_TOTP_ENCRYPTION_KEY` | 32-byte base64 key for TOTP secrets at rest |
| `ADMIN_SESSION_HOURS` | Admin MFA session TTL (default 8) |
| `ADMIN_IP_ALLOWLIST` | Optional comma-separated CIDRs for `/admin` |
| `ALERT_WEBHOOK_URL`, `ALERT_DIGEST_HOUR_UTC` | Alerts webhook + digest hour |
| `MEDIA_CONCURRENCY` | Media job concurrency (default 2) |
| `POSTHOG_KEY`, `SENTRY_DSN` | Optional analytics / errors |
| `E2E_AUTH_BYPASS` | Test-only; the app refuses to start with it in production |

## 6. Verify

Detailed deploy/troubleshooting steps: `docs/RAILWAY.md`.


```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e   # requires a built app on port 3100 (Playwright starts it)
npm run build
```

See `docs/RUNBOOK.md` for operational runbooks and `docs/PLAN.md` for the
milestone map and file ownership.