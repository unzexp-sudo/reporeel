# RepoReel — Runbook

Operational procedures for Phase 1. Commands assume a checkout with the
environment configured (see `docs/SETUP.md`).

## Restore the database from a dump

The nightly `backup.pgdump` job writes custom-format dumps to the backups
bucket at `db/YYYY/MM/DD.dump` (14 daily + 8 weekly kept).

1. Download the dump from the backups bucket (Railway console or the S3 CLI).
2. Create a fresh Postgres (or empty the target database).
3. Restore:
   ```bash
   pg_restore --no-owner --clean --if-exists -d "$DATABASE_URL" ./2026-12-09.dump
   ```
4. Re-run the schema extras (triggers, indexes, extensions) because they are
   not guaranteed to survive `--clean`:
   ```bash
   npm run db:migrate
   npx tsx scripts/db-extras.ts
   ```
5. Point `DATABASE_URL` at the restored database and verify `/api/ready`.

Rehearse this once a month against a throwaway database (spec §12.4). A
restore that has never been rehearsed is not a backup.

## Regenerate renditions from originals

If `play_720`, `play_480`, `preview`, `poster` or `download` renditions are
missing or corrupt, they can be regenerated from the untouched original:

- In the admin panel, open the video and choose **Reprocess** (enqueues
  `media.process`). Poster frame changes use **media.poster** at a chosen
  timestamp.
- The worker transcribes/transcodes the original into every rendition; the
  original at `videos/{videoId}/original.mp4` is never modified.
- If the whole pipeline is needed, run the worker: `npm run worker`.

## Rotate secrets

| Secret | How to rotate | Notes |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | Replace in Railway, restart web | Invalidates all sessions; users sign in again |
| `ADMIN_TOTP_ENCRYPTION_KEY` | Replace, then reset every member’s MFA | Old TOTP secrets become unreadable; use `scripts/reset-totp.ts` |
| `GOOGLE_CLIENT_SECRET` / `GITHUB_CLIENT_SECRET` | Rotate in the provider console, update Railway | Providers keep working; no data loss |
| `GITHUB_API_TOKEN` | Revoke and issue a new fine-grained token | See the token section below |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Rotate bucket keys, update Railway | Media URLs are presigned and continue to work until expiry |

Rotate secrets whenever a team member leaves (spec §14.1). Never commit
`.env` files.

## Add or remove a team member

- **Add**: as an Owner/Admin use **Admin → Team → Invite** with the member’s
  verified email and role. The invite is consumed on the member’s first
  sign-in, then they enrol TOTP before touching `/admin`.
- **Remove**: **Admin → Team → Revoke** (or change role). Removing a member
  does not delete their user account, only their admin access.
- **Break-glass**: `npm run db:bootstrap` (scripts/bootstrap-owner.ts) adds an
  Owner directly; `npm run db:reset-totp` (scripts/reset-totp.ts) resets a
  member’s TOTP if they lose their device. Both write to the audit log.

## GitHub token rate-limited or revoked

Symptoms: ingestion (`ingest.run` / `repos.sync`) fails with HTTP 403 or 429,
the admin dashboard health strip shows quota near zero, or jobs report
"rate limit" errors.

1. Check the admin **Operations → Jobs** monitor and the ingest run history.
2. Issue a fresh fine-grained token with public-repository read access only
   and set `GITHUB_API_TOKEN`.
3. Restart the worker so it picks up the new token.
4. If you hit a temporary 429, the jobs retry with exponential backoff; do not
   raise `pages_per_topic` until the quota recovers.

## Media latency / CDN follow-up

Media bytes flow directly from the bucket to the browser (never through web).
All URLs come from one function, `getMediaUrl`, so delivery can change without
touching components.

- Measure playback start from target regions before launch.
- If latency is poor, put a pull-through CDN (for example Bunny.net) in front
  of the bucket and change `getMediaUrl` to return CDN URLs. The seam exists
  for exactly this.

## CSP hardening follow-up

Prerendered public pages use a strict CSP with `script-src 'self'` and no
per-request nonce (a nonce would force dynamic rendering and kill ISR) — see
DECISIONS #7.

- Admin responses are `no-store` and `noindex`.
- The embed route allows `frame-ancestors *`; everything else is `'self'`.
- If a future page needs inline scripts, revisit the nonce strategy; prefer
  moving the cache handler to Redis before scaling web past one replica.

## Backup restore rehearsal

At least monthly:

1. Take the most recent dump and restore it into a fresh Postgres (see the
   restore section above).
2. Confirm `/api/ready` is OK, the catalog loads and an admin can sign in.
3. Delete the throwaway database. Record the date and outcome in the audit log.
