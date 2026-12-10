# Deploying RepoReel to Railway

Two services from this repo (web + worker) plus Postgres, Redis and two Buckets.
Railway can build either with Nixpacks (repo root) or with the Dockerfiles. Both
paths start the app on **port 8080**.

## 1. Service settings

| Setting | web | worker |
| --- | --- | --- |
| Builder | `Dockerfile.web` **or** Nixpacks | `Dockerfile.worker` **or** Nixpacks |
| Start command | `node scripts/start.mjs` (Docker image CMD) | `npm run worker:prod` (Docker image CMD) |
| Target port | **8080** (Settings → Networking) | n/a, no domain |
| Healthcheck path | `/api/health` | none |
| Pre-deploy command | `npm run db:migrate:runtime` | none |
| Replicas | 1 (ISR cache is per instance) | 1 |

`scripts/start.mjs` binds `0.0.0.0:8080` unless `PORT` is set, so Railway's
default proxy target works without extra configuration. `output: "standalone"`
is enabled and `npm run build` triggers the `postbuild` hook, which copies
`.next/static` and `public` next to the standalone server.

If you keep Nixpacks, leave the start command at `npm start` (it runs
`scripts/start.mjs`) and make sure the target port is 8080.

## 2. Variables (web; the worker needs the same database/Redis/bucket/AI values)

```
NODE_ENV=production
NEXT_PUBLIC_SITE_URL=https://your-domain          # also the Docker build arg
BETTER_AUTH_URL=https://your-domain
BETTER_AUTH_SECRET=<openssl rand -base64 32>      # >= 16 chars
DATABASE_URL=<Postgres.DATABASE_URL>              # private network URL
REDIS_URL=<Redis.REDIS_URL>
S3_ENDPOINT=<Bucket.S3_ENDPOINT>
S3_REGION=<Bucket.S3_REGION>
S3_ACCESS_KEY_ID=<Bucket.S3_ACCESS_KEY_ID>
S3_SECRET_ACCESS_KEY=<Bucket.S3_SECRET_ACCESS_KEY>
S3_BUCKET_MEDIA=<Bucket.S3_BUCKET_NAME>
S3_BUCKET_BACKUPS=<Backups.S3_BUCKET_NAME>
S3_LOCAL_STUB=false                               # CRITICAL in production
INTERNAL_API_SECRET=<openssl rand -hex 16>
ADMIN_TOTP_ENCRYPTION_KEY=<openssl rand -base64 32>   # must decode to 32 bytes
ADMIN_BOOTSTRAP_OWNERS=you@example.com
GOOGLE_CLIENT_ID=..., GOOGLE_CLIENT_SECRET=...
GITHUB_CLIENT_ID=..., GITHUB_CLIENT_SECRET=...
GITHUB_API_TOKEN=...            # worker ingestion
DEEPSEEK_API_KEY=...            # worker AI
ALERT_WEBHOOK_URL=...           # optional
```

Use Railway variable references (`${{Service.VAR}}`) for the database, Redis
and bucket values. Never set `E2E_AUTH_BYPASS` on Railway: the app refuses to
start in production with it.

`/api/ready` returns 503 and names the failing check until all of these are
true: database reachable, Redis reachable, `S3_LOCAL_STUB` not `true`,
`BETTER_AUTH_SECRET` >= 16 chars, `ADMIN_TOTP_ENCRYPTION_KEY` a 32-byte base64
key. `/api/health` is liveness only and is what the Railway healthcheck should
use.

## 3. First deploy

1. Pre-deploy runs `npm run db:migrate:runtime` (production dependencies only;
   generated SQL is in `drizzle/`).
2. Optionally seed once from the web service shell: `npm run db:seed` (idempotent).
3. Check `https://your-domain/api/health` then `/api/ready`.
4. Sign in with the `ADMIN_BOOTSTRAP_OWNERS` email, open `/admin`, enrol TOTP.

## 4. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Railway "Not Found — the train has not arrived at the station" | Nothing is serving the port the domain proxies to. The app bound 3000 while the domain targets 8080, or no deployment is healthy. | Deploy logs must show `[start] RepoReel web on 0.0.0.0:8080`. If not, set the target port to 8080 or set `PORT=8080`. Confirm the latest deployment is Active. |
| "Application failed to respond" | Container started then crashed (missing required variable). | Look for `Invalid environment configuration` in the logs and add the missing variables. |
| Sign-in buttons do nothing | `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (or the GitHub pair) are not set. The dialog now says "Sign-in is not configured on this deployment yet"; `GET /api/auth/providers` reports what is live. | Set both halves of at least one provider pair and redeploy. |
| `redirect_uri_mismatch` from Google/GitHub, or sign-in ends on `localhost` | `BETTER_AUTH_URL` is not the public domain, so the callback URL is built from localhost. | Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` to the same `https://` URL, redeploy, and register `{URL}/api/auth/callback/google` (and `/github`) in the provider console. |
| Build fails with `Invalid environment configuration - DATABASE_URL` | Build-time prerender touched the env validator. | Database-backed routes are `force-dynamic`; rebuild from `main`. |
| Pre-deploy fails | `drizzle-kit` is not in the runtime image. | Use `npm run db:migrate:runtime`, not `db:migrate`. |
| `/api/ready` 503 with `objectStorage:false` | `S3_LOCAL_STUB=true` was copied from `.env.example`. | Set it to `false`; otherwise media 404s. |
| Media 403/404 in production | Wrong bucket variables. | Fix the four S3 variables and both bucket names, then redeploy. |
| Admin 500 after sign-in | `ADMIN_TOTP_ENCRYPTION_KEY` is not 32 bytes of base64. | Regenerate with `openssl rand -base64 32`. |
| Worker exits immediately | Cannot reach Postgres, or pg-boss migration failed. | Use the private-network `DATABASE_URL`; check worker logs. |


## 5. Self-check without log access

Every deploy exposes a secret-free configuration report:

```bash
curl -s https://your-domain/api/diagnostics | jq
```

It lists each missing or still-local variable (names and reasons only, never
values), and the same list is printed to the container logs at boot as
`[boot] N production configuration problem(s): ...`, followed by
`[boot] postgres reachable` or the connection error.

## 6. After the first deploy

- `/api/health` and `/api/ready` are 200 on the public domain.
- Home renders posters loaded from the bucket (presigned URLs).
- `/admin` is 404 while signed out and shows TOTP enrolment after sign-in.
- Worker logs: `[worker] registered queues, schedules and handlers`.
- Trigger `ingest.run` once with a real `GITHUB_API_TOKEN`.