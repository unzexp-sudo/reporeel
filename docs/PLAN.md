# Build plan and file ownership

Phase 1 is built in the milestone order of spec section 17 (M0 → M6). This file
is the coordination contract between parallel agents: **only the owner writes a
path**. If you need a change in someone else's file, message the lead.

## Foundation (done, owned by lead)

| Area | Paths |
| --- | --- |
| Tooling and config | `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `drizzle.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `.npmrc` |
| Brand, taxonomy, slugs | `src/config/*` |
| Design system | `src/app/globals.css`, `src/components/ui/*` |
| DB | `src/server/db/schema.ts`, `src/server/db/index.ts`, `drizzle/*`, `scripts/db-extras.ts`, `scripts/dev-db.ts` |
| Auth core | `src/server/auth/{auth,hooks,session,permissions,admin-mfa}.ts`, `src/lib/auth-client.ts`, `src/components/auth/login-dialog*.tsx` |
| Media seam | `src/server/media/{storage,sign}.ts` |
| Env, utils, validators | `src/lib/{env,utils,cursor,constants}.ts`, `src/lib/validators/*` |
| API helpers | `src/server/api/{errors,request}.ts` |
| Queue transport | `src/server/jobs/queue.ts`, `worker/index.ts` |
| Shared services | `src/server/services/{repos,settings,audit}.ts` (catalog may extend repos.ts) |
| Shell | `src/app/layout.tsx`, `src/app/(public)/layout.tsx`, `src/components/layout/*`, `src/components/search/command-palette.tsx`, `src/proxy.ts` |
| Routes | `src/app/api/{health,ready,auth,media}`, `src/app/{not-found,error}.tsx` |

## Agent ownership

### O1 catalog
`src/app/(public)/{page.tsx,explore,feed,search,[owner]/[repo],r/[owner]/[repo],goal,category,collections}`,
`src/app/api/{repos,feed,search,taxonomy,og}`, `src/app/{sitemap.ts,robots.ts}`,
`src/components/{video,repo,catalog}/*`, `src/lib/seo.ts`,
`src/server/services/{repos.ts (extend),search.ts,og.tsx}`.

### O2 community
`src/app/(public)/{saved,settings,request,u,lists,embed,about,legal,logout}`,
`src/app/api/{favorites,lists,requests,reports,me,events,download,share-image,test-auth}`,
`src/components/{list,share,profile}/*`, `src/lib/guest-favorites.ts`,
`src/server/services/{favorites,lists,requests,reports,events,profiles}.ts`.

### O3 admin
`src/app/(admin)/**`, `src/app/api/admin/**`, `src/components/admin/**`,
`src/server/services/admin/*.ts`.

### O4 ops
`worker/**`, `src/server/jobs/{handlers.ts,definitions.ts}`,
`src/server/media/{ffmpeg,renditions}.ts`, `src/server/github/**`,
`src/server/ai/**`, `src/server/services/{ingest,stats,trending,videos,publish}.ts`,
`src/app/api/internal/revalidate/route.ts`, `scripts/{seed.ts,fixtures.ts}`.

### O5 qa
`tests/**`, `.github/workflows/**`, `docs/{SETUP,RUNBOOK}.md`, `README.md`,
`docs/DECISIONS.md` (append only), generated `public/watermark.png`.

## Shared contracts (do not change without telling the lead)

- `RepoCard` and filter schemas: `src/lib/validators/repo.ts`
- Catalog reads: `listRepos`, `getRepoPageData`, `getFeedRepos`, `getHomeData`,
  `searchRepos`, `getTaxonomy`, `getCollectionDetail` in `src/server/services/repos.ts`
- Auth: `getCurrentUser`, `requireUser`, `requireAdmin(capability, opts)`
- API: `parseJson`, `parseQuery`, `getApiContext`, `errorResponse`, `ApiError`
- Media: `getMediaUrl`, `getVideoMediaUrls`, `getDownloadUrl`, `putObject`,
  `uploadStream`, `readLocalObject`
- Jobs: `JOB_NAMES`, `sendJob`, `ensureQueuesAndSchedules`
- Settings: `getSetting`/`setSetting` + typed defaults in `src/config/settings-defaults.ts`
- Audit: `withAudit`/`writeAudit`
- UI kit: `src/components/ui/*` (button, input, textarea, label, badge, card,
  dialog, sheet, tabs, dropdown-menu, avatar, skeleton, switch, separator,
  tooltip, popover, scroll-area, select, checkbox, progress, alert-dialog,
  empty-state, spinner)

## Ground rules for every agent

1. Do not edit foundation files. Ask the lead instead.
2. `npx tsc --noEmit` must be clean before you report done.
3. `npx next build` must pass for the whole app; run it before reporting.
4. Never start a long-lived `next dev` server; the QA agent owns browser runs.
5. Never drop or migrate the database destructively; use `npm run db:migrate`.
6. No `any` without a comment. Zod on every API input. No secrets in logs.
7. Use the existing UI primitives and design tokens; no ad-hoc colors.
