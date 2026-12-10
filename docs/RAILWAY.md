# Deploying RepoReel to Railway

**Live deployment:** https://reporeel-production.up.railway.app
(project `wonderful-enjoyment`, environment `production`).

Two services from this repo plus managed Postgres and Redis:

| Service | What it is | Notes |
| --- | --- | --- |
| `reporeel` | Next.js web app | public domain, port 8080, healthcheck `/api/health` |
| `worker` | pg-boss worker | no public domain, `npm run worker:prod` |
| `Postgres-eSNx` | PostgreSQL | referenced as `${{Postgres-eSNx.DATABASE_URL}}` |
| `Redis-y5Qo` | Redis | referenced as `${{Redis-y5Qo.REDIS_URL}}` |

## How each service is configured

Railway's older **Config as Code** (`railway.json`) is deprecated in favour of
Infrastructure as Code (`.railway/railway.ts`), so the settings below live in
each service's configuration (dashboard, CLI or API) rather than in the repo:

**web (`reporeel`)**

- Builder: Nixpacks (`nixpacks.toml` installs `ffmpeg` + `postgresql-client`).
- Start command: `node scripts/start.mjs`
  - binds `0.0.0.0:8080` (Railway's proxy port). Railway sets `HOSTNAME` to the
    container name, and Next's standalone server would otherwise bind to that
    unreachable interface and the edge returns 502.
  - runs the standalone server; `npm run build`'s `postbuild` hook copies
    `.next/static` and `public` next to it.
- Healthcheck path: `/api/health`.
- Pre-deploy command (idempotent, runs on every deploy):
  `npm run db:migrate:runtime && npx tsx scripts/db-extras.ts && npx tsx scripts/seed.ts`
  - migrations (production dependencies only), then database triggers/partial
    indexes, then the fixture catalog. Seed skips repositories that exist, so
    later deploys only recompute trending.
- Restart policy: `ON_FAILURE`.

**worker**

- Builder: Nixpacks, start command `npm run worker:prod`.
- Build command: `echo "worker: skipping Next.js build"` — the worker does not
  need the web build, and skipping it avoids duplicating the frontend toolchain.
- No healthcheck path and no pre-deploy command (it is a background process).
- Restart policy: `ALWAYS`.

## Variables

Web service (`reporeel`):

```
NODE_ENV=production
NEXT_PUBLIC_SITE_URL=https://reporeel-production.up.railway.app   # build-time inlined
BETTER_AUTH_URL=https://reporeel-production.up.railway.app
WEB_INTERNAL_URL=https://reporeel-production.up.railway.app
DATABASE_URL=${{Postgres-eSNx.DATABASE_URL}}
REDIS_URL=${{Redis-y5Qo.REDIS_URL}}
MEDIA_DRIVER=db              # see 'Media' below
S3_LOCAL_STUB=false
BETTER_AUTH_SECRET=<openssl rand -base64 32>
ADMIN_TOTP_ENCRYPTION_KEY=<openssl rand -base64 32>   # must decode to 32 bytes
INTERNAL_API_SECRET=<openssl rand -hex 16>
ADMIN_BOOTSTRAP_OWNERS=<your verified email>
NPM_CONFIG_PRODUCTION=false  # build needs devDependencies (Tailwind loader, TS)
```

Worker service references the web values where possible
(`${{reporeel.BETTER_AUTH_SECRET}}`, ...) and has the same database, Redis and
media variables.

## Media

Railway Buckets cannot currently be created through the CLI/API, so this
deployment uses **`MEDIA_DRIVER=db`**: fixture media (posters + 480/720
renditions, ~25 MB for 24 repos) is stored in the `media_objects` table and
served by the app at `/api/media/...`. The S3/presigned path remains the
production default and is selected by setting `MEDIA_DRIVER=s3` plus
`S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`,
`S3_BUCKET_MEDIA`, `S3_BUCKET_BACKUPS` once a bucket exists.

## Verifying a deploy

```bash
curl -s https://<domain>/api/health          # {"ok":true}
curl -s https://<domain>/api/ready           # {"ok":true,checks:{...}}
curl -s https://<domain>/api/diagnostics     # secret-free config report
```

`/api/ready` reports each failing check (database, Redis, media storage, auth
secret, TOTP key). `/api/diagnostics` lists missing or still-local variables with
names only, and the same list is printed to the deploy logs at boot as
`[boot] N production configuration problem(s): ...`, followed by
`[boot] postgres reachable`.

Expected deploy logs:

```
[start] RepoReel web on 0.0.0.0:8080 (standalone)
✓ Ready in 0ms
[boot] postgres reachable
```

Worker logs: `[worker] registered queues, schedules and handlers`.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Railway "Not Found — the train has not arrived" | No container serving the proxy's target port. | Deploy logs must show `[start] ... 0.0.0.0:8080`; set target port 8080 and attach the domain to the web service. |
| 502 "Application failed to respond" | Process bound the wrong interface (Railway `HOSTNAME`) or crashed. | `scripts/start.mjs` forces `BIND_HOST=0.0.0.0`; check `/api/health` in the logs and the boot report. |
| Build fails: `Cannot find module '@tailwindcss/turbopack'` | The install pruned devDependencies (`NODE_ENV=production`). | Keep `NPM_CONFIG_PRODUCTION=false` on services that run `next build`. |
| Build fails: `Invalid environment configuration - DATABASE_URL` | Build-time prerender touched the env validator. | Database-backed routes are `force-dynamic`; the build needs no database. |
| Pre-deploy fails: `ERR_MODULE_NOT_FOUND drizzle-orm` | Runtime image lacked the migrator dependency. | `db:migrate:runtime` uses production dependencies and `Dockerfile.web` copies `drizzle-orm` into the standalone tree. |
| `/api/ready` 503 `objectStorage:false` | `S3_LOCAL_STUB=true` in production and no `MEDIA_DRIVER=db`. | Use `MEDIA_DRIVER=db` or configure a bucket. |
| Admin 404 after sign-in | No `admin_members` row. | Set `ADMIN_BOOTSTRAP_OWNERS` to the verified sign-in email and sign in once. |
| Sign-in unavailable | OAuth credentials are unset (`/api/diagnostics` reports `OAUTH`). | Create Google and GitHub OAuth apps (below). |

## OAuth setup (still required for sign-in and /admin)

1. Google Cloud console -> OAuth client (Web application):
   redirect URI `https://<domain>/api/auth/callback/google`.
2. GitHub -> Settings -> Developer settings -> OAuth Apps:
   callback URL `https://<domain>/api/auth/callback/github`.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`,
   `GITHUB_CLIENT_SECRET` on the web service.
4. Sign in with the `ADMIN_BOOTSTRAP_OWNERS` email, open `/admin`, enrol TOTP.

## Security note

Railway CLI/API tokens must never be committed. The local CLI home used during
this deploy is ignored via `.gitignore` (`/.railway-home`), and a token that was
briefly present in this repository's history was revoked. If you need to run
automated deploys again, use a fresh account token via `RAILWAY_TOKEN` and never
place it inside the repo.
