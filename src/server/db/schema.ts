import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  customType,
  date,
  index,
  inet,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  AdminRole,
  Cost,
  Difficulty,
  PipelineStage,
  RepoStatus,
  VideoStatus,
} from "@/lib/constants";
import type { HowToStep } from "@/lib/validators/repo";
import type { PipelineScript } from "@/lib/validators/pipeline";

/** Postgres tsvector, maintained by a trigger (see scripts/db-extras.ts). */
const tsvector = customType<{ data: string; notNull: false }>({
  dataType: () => "tsvector",
});

/** Raw bytes, used by the Postgres media driver (small fixture assets only). */
const bytea = customType<{ data: Buffer; notNull: true; default: false }>({
  dataType: () => "bytea",
});

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/* ---------------------------------------------------------------------------
   Better Auth tables. Field names follow the Better Auth Drizzle adapter
   (generated with the Better Auth CLI shape, renamed to auth_* models).
   --------------------------------------------------------------------------- */

export const authUser = pgTable("auth_user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt,
  updatedAt,
}, (t) => [uniqueIndex("auth_user_email_uq").on(t.email)]);

export const authSession = pgTable("auth_session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull(),
  createdAt,
  updatedAt,
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => authUser.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("auth_session_token_uq").on(t.token), index("auth_session_user_idx").on(t.userId)]);

export const authAccount = pgTable("auth_account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => authUser.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt,
  updatedAt,
}, (t) => [index("auth_account_user_idx").on(t.userId)]);

export const authVerification = pgTable("auth_verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt,
  updatedAt,
}, (t) => [index("auth_verification_identifier_idx").on(t.identifier)]);

/* ---------------------------------------------------------------------------
   People
   --------------------------------------------------------------------------- */

export const profiles = pgTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => authUser.id, { onDelete: "cascade" }),
  username: text("username").notNull(),
  displayName: text("display_name"),
  bio: text("bio"),
  avatarUrl: text("avatar_url"),
  isPublic: boolean("is_public").notNull().default(false),
  status: text("status").$type<"active" | "suspended" | "banned">().notNull().default("active"),
  usernameChangedAt: timestamp("username_changed_at", { withTimezone: true }),
  createdAt,
  updatedAt,
}, (t) => [
  uniqueIndex("profiles_username_uq").on(sql`lower(${t.username})`),
  check("profiles_bio_len", sql`char_length(${t.bio}) <= 280`),
  check("profiles_status_chk", sql`${t.status} in ('active','suspended','banned')`),
]);

export const adminMembers = pgTable("admin_members", {
  userId: text("user_id")
    .primaryKey()
    .references(() => authUser.id, { onDelete: "cascade" }),
  role: text("role").$type<AdminRole>().notNull(),
  totpSecretEnc: text("totp_secret_enc"),
  totpEnrolledAt: timestamp("totp_enrolled_at", { withTimezone: true }),
  recoveryCodesHash: text("recovery_codes_hash").array().notNull().default(sql`'{}'::text[]`),
  createdBy: text("created_by").references(() => authUser.id),
  createdAt,
}, (t) => [check("admin_members_role_chk", sql`${t.role} in ('owner','admin','editor','video_ops','moderator','analyst')`)]);

export const adminInvites = pgTable("admin_invites", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull(),
  role: text("role").$type<AdminRole>().notNull(),
  invitedBy: text("invited_by").references(() => authUser.id),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt,
}, (t) => [uniqueIndex("admin_invites_open_uq").on(sql`lower(${t.email})`).where(sql`accepted_at is null`)]);

/* ---------------------------------------------------------------------------
   Taxonomy
   --------------------------------------------------------------------------- */

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  icon: text("icon"),
  color: text("color"),
  sort: integer("sort").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  emoji: text("emoji"),
  description: text("description"),
  sort: integer("sort").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

/* ---------------------------------------------------------------------------
   Catalog
   --------------------------------------------------------------------------- */

export const repos = pgTable("repos", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  githubId: bigint("github_id", { mode: "number" }).notNull().unique(),
  owner: text("owner").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  homepageUrl: text("homepage_url"),
  language: text("language"),
  licenseSpdx: text("license_spdx"),
  topics: text("topics").array().notNull().default(sql`'{}'::text[]`),
  stars: integer("stars").notNull().default(0),
  forks: integer("forks").notNull().default(0),
  openIssues: integer("open_issues").notNull().default(0),
  isArchived: boolean("is_archived").notNull().default(false),
  isFork: boolean("is_fork").notNull().default(false),
  ghCreatedAt: timestamp("gh_created_at", { withTimezone: true }),
  ghPushedAt: timestamp("gh_pushed_at", { withTimezone: true }),
  readmeExcerpt: text("readme_excerpt"),
  hasInstaller: boolean("has_installer").notNull().default(false),
  hasDocker: boolean("has_docker").notNull().default(false),
  // editorial
  title: text("title"),
  tagline: text("tagline"),
  summary: text("summary"),
  whoFor: text("who_for").array().notNull().default(sql`'{}'::text[]`),
  whatYouNeed: text("what_you_need").array().notNull().default(sql`'{}'::text[]`),
  difficulty: text("difficulty").$type<Difficulty>(),
  cost: text("cost").$type<Cost>().notNull().default("free"),
  needsGpu: boolean("needs_gpu").notNull().default(false),
  platforms: text("platforms").array().notNull().default(sql`'{}'::text[]`),
  demoUrl: text("demo_url"),
  howToSteps: jsonb("how_to_steps").$type<HowToStep[]>().notNull().default(sql`'[]'::jsonb`),
  // lifecycle
  status: text("status").$type<RepoStatus>().notNull().default("candidate"),
  rejectReason: text("reject_reason"),
  snoozedUntil: timestamp("snoozed_until", { withTimezone: true }),
  featuredRank: integer("featured_rank"),
  aiScore: numeric("ai_score", { precision: 4, scale: 2 }),
  aiMeta: jsonb("ai_meta").notNull().default(sql`'{}'::jsonb`),
  // derived
  starsDelta1d: integer("stars_delta_1d").notNull().default(0),
  starsDelta7d: integer("stars_delta_7d").notNull().default(0),
  starsDelta30d: integer("stars_delta_30d").notNull().default(0),
  trendingScore: numeric("trending_score", { precision: 8, scale: 4 }).notNull().default("0"),
  saveCount: integer("save_count").notNull().default(0),
  views7d: integer("views_7d").notNull().default(0),
  searchTsv: tsvector("search_tsv"),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt,
  updatedAt,
}, (t) => [
  uniqueIndex("repos_fullname_uq").on(sql`lower(${t.owner})`, sql`lower(${t.name})`),
  index("repos_queue").on(t.status, t.aiScore),
  check("repos_tagline_len", sql`char_length(${t.tagline}) <= 90`),
  check("repos_cost_chk", sql`${t.cost} in ('free','needs_api_key','paid_service')`),
  check("repos_difficulty_chk", sql`${t.difficulty} is null or ${t.difficulty} in ('no_code','copy_paste','developer')`),
  check("repos_status_chk", sql`${t.status} in ('candidate','snoozed','approved','published','hidden','rejected','delisted')`),
]);

export const repoAliases = pgTable("repo_aliases", {
  oldOwner: text("old_owner").notNull(),
  oldName: text("old_name").notNull(),
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.oldOwner, t.oldName] })]);

export const repoCategories = pgTable("repo_categories", {
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "cascade" }),
  isPrimary: boolean("is_primary").notNull().default(false),
}, (t) => [primaryKey({ columns: [t.repoId, t.categoryId] })]);

export const repoGoals = pgTable("repo_goals", {
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  goalId: integer("goal_id")
    .notNull()
    .references(() => goals.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.repoId, t.goalId] })]);

export const repoAlternatives = pgTable("repo_alternatives", {
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  altRepoId: uuid("alt_repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  sort: integer("sort").notNull().default(0),
}, (t) => [
  primaryKey({ columns: [t.repoId, t.altRepoId] }),
  check("repo_alternatives_self_chk", sql`${t.repoId} <> ${t.altRepoId}`),
]);

export const starSnapshots = pgTable("star_snapshots", {
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  stars: integer("stars").notNull(),
  forks: integer("forks").notNull(),
}, (t) => [primaryKey({ columns: [t.repoId, t.day] })]);

/* ---------------------------------------------------------------------------
   Videos
   --------------------------------------------------------------------------- */

export const videos = pgTable("videos", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  status: text("status").$type<VideoStatus>().notNull().default("uploaded"),
  isCurrent: boolean("is_current").notNull().default(false),
  hookText: text("hook_text"),
  durationMs: integer("duration_ms"),
  width: integer("width"),
  height: integer("height"),
  sizeBytes: bigint("size_bytes", { mode: "number" }),
  posterTimeMs: integer("poster_time_ms").notNull().default(1000),
  originalKey: text("original_key"),
  play720Key: text("play720_key"),
  play480Key: text("play480_key"),
  previewKey: text("preview_key"),
  posterKey: text("poster_key"),
  posterSmKey: text("poster_sm_key"),
  downloadKey: text("download_key"),
  captionsKey: text("captions_key"),
  source: text("source").$type<"manual" | "pipeline">().notNull().default("manual"),
  warnings: text("warnings").array().notNull().default(sql`'{}'::text[]`),
  error: text("error"),
  uploadedBy: text("uploaded_by").references(() => authUser.id),
  publishAt: timestamp("publish_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt,
  updatedAt,
}, (t) => [
  uniqueIndex("videos_repo_version_uq").on(t.repoId, t.version),
  uniqueIndex("videos_current_uq").on(t.repoId).where(sql`is_current`),
  index("videos_due").on(t.publishAt).where(sql`status = 'ready' and publish_at is not null`),
  check("videos_status_chk", sql`${t.status} in ('uploaded','processing','ready','published','failed','archived')`),
]);

/* ---------------------------------------------------------------------------
   Content pipeline (repo → script → video → published)
   --------------------------------------------------------------------------- */

export const contentPipeline = pgTable("content_pipeline", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  stage: text("stage").$type<PipelineStage>().notNull().default("script_review"),
  script: jsonb("script").$type<PipelineScript | null>(),
  scriptComment: text("script_comment"),
  scriptApprovedAt: timestamp("script_approved_at", { withTimezone: true }),
  videoId: uuid("video_id").references(() => videos.id, { onDelete: "set null" }),
  videoComment: text("video_comment"),
  videoApprovedAt: timestamp("video_approved_at", { withTimezone: true }),
  attempts: integer("attempts").notNull().default(0),
  error: text("error"),
  createdAt,
  updatedAt,
}, (t) => [
  uniqueIndex("content_pipeline_repo_uq").on(t.repoId),
  index("content_pipeline_stage_idx").on(t.stage),
  check(
    "content_pipeline_stage_chk",
    sql`${t.stage} in ('script_review','script_changes','script_approved','video_pending','video_review','video_changes','published','failed')`,
  ),
]);

/* ---------------------------------------------------------------------------
   Collections
   --------------------------------------------------------------------------- */

export const collections = pgTable("collections", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  coverRepoId: uuid("cover_repo_id").references(() => repos.id, { onDelete: "set null" }),
  isPublished: boolean("is_published").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  createdBy: text("created_by").references(() => authUser.id),
  createdAt,
  updatedAt,
});

export const collectionItems = pgTable("collection_items", {
  collectionId: uuid("collection_id")
    .notNull()
    .references(() => collections.id, { onDelete: "cascade" }),
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  blurb: text("blurb"),
}, (t) => [primaryKey({ columns: [t.collectionId, t.repoId] })]);

/* ---------------------------------------------------------------------------
   Media objects (MEDIA_DRIVER=db fallback; S3 buckets are the primary path)
   --------------------------------------------------------------------------- */

export const mediaObjects = pgTable("media_objects", {
  key: text("key").primaryKey(),
  bytes: bytea("bytes").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt,
});

/* ---------------------------------------------------------------------------
   User content
   --------------------------------------------------------------------------- */

export const favorites = pgTable("favorites", {
  userId: text("user_id")
    .notNull()
    .references(() => authUser.id, { onDelete: "cascade" }),
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  createdAt,
}, (t) => [
  primaryKey({ columns: [t.userId, t.repoId] }),
  index("favorites_repo").on(t.repoId),
  index("favorites_user_recent").on(t.userId, t.createdAt),
]);

export const lists = pgTable("lists", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id")
    .notNull()
    .references(() => authUser.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  isPublic: boolean("is_public").notNull().default(false),
  createdAt,
  updatedAt,
}, (t) => [
  check("lists_title_len", sql`char_length(${t.title}) between 1 and 80`),
  check("lists_description_len", sql`char_length(${t.description}) <= 280`),
]);

export const listItems = pgTable("list_items", {
  listId: uuid("list_id")
    .notNull()
    .references(() => lists.id, { onDelete: "cascade" }),
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  note: text("note"),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.listId, t.repoId] }),
  check("list_items_note_len", sql`char_length(${t.note}) <= 200`),
]);

export const repoRequests = pgTable("repo_requests", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  githubFullName: text("github_full_name").notNull(),
  githubId: bigint("github_id", { mode: "number" }),
  repoId: uuid("repo_id").references(() => repos.id, { onDelete: "set null" }),
  requestedBy: text("requested_by").references(() => authUser.id, { onDelete: "set null" }),
  status: text("status").$type<"open" | "accepted" | "declined" | "done">().notNull().default("open"),
  declineReason: text("decline_reason"),
  voteCount: integer("vote_count").notNull().default(1),
  createdAt,
  updatedAt,
}, (t) => [
  uniqueIndex("repo_requests_name_uq").on(sql`lower(${t.githubFullName})`),
  check("repo_requests_status_chk", sql`${t.status} in ('open','accepted','declined','done')`),
]);

export const requestVotes = pgTable("request_votes", {
  requestId: uuid("request_id")
    .notNull()
    .references(() => repoRequests.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => authUser.id, { onDelete: "cascade" }),
  createdAt,
}, (t) => [primaryKey({ columns: [t.requestId, t.userId] })]);

export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  reporterUserId: text("reporter_user_id").references(() => authUser.id, { onDelete: "set null" }),
  targetType: text("target_type").$type<"repo" | "list" | "profile" | "request">().notNull(),
  targetId: text("target_id").notNull(),
  reason: text("reason").$type<"spam" | "offensive" | "broken" | "copyright" | "other">().notNull(),
  details: text("details"),
  status: text("status").$type<"open" | "actioned" | "dismissed">().notNull().default("open"),
  handledBy: text("handled_by").references(() => authUser.id),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  createdAt,
}, (t) => [
  check("reports_target_chk", sql`${t.targetType} in ('repo','list','profile','request')`),
  check("reports_reason_chk", sql`${t.reason} in ('spam','offensive','broken','copyright','other')`),
  check("reports_status_chk", sql`${t.status} in ('open','actioned','dismissed')`),
  check("reports_details_len", sql`char_length(${t.details}) <= 1000`),
]);

/* ---------------------------------------------------------------------------
   Analytics
   --------------------------------------------------------------------------- */

export const events = pgTable("events", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  ts: timestamp("ts", { withTimezone: true }).notNull().defaultNow(),
  type: text("type").notNull(),
  repoId: uuid("repo_id"),
  userId: text("user_id"),
  anonId: text("anon_id"),
  props: jsonb("props").notNull().default(sql`'{}'::jsonb`),
  referrer: text("referrer"),
  utm: jsonb("utm"),
}, (t) => [
  index("events_type_ts").on(t.type, t.ts),
  index("events_repo_ts").on(t.repoId, t.ts),
]);

export const repoStatsDaily = pgTable("repo_stats_daily", {
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  views: integer("views").notNull().default(0),
  plays: integer("plays").notNull().default(0),
  completes: integer("completes").notNull().default(0),
  saves: integer("saves").notNull().default(0),
  shares: integer("shares").notNull().default(0),
  opens: integer("opens").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.repoId, t.day] })]);

/* ---------------------------------------------------------------------------
   Operations
   --------------------------------------------------------------------------- */

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: text("updated_by").references(() => authUser.id),
  updatedAt,
});

export const curatedSources = pgTable("curated_sources", {
  id: serial("id").primaryKey(),
  url: text("url").notNull().unique(),
  kind: text("kind").$type<"awesome_list">().notNull().default("awesome_list"),
  isEnabled: boolean("is_enabled").notNull().default(true),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
});

export const ingestRuns = pgTable("ingest_runs", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  source: text("source").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  found: integer("found").notNull().default(0),
  newCandidates: integer("new_candidates").notNull().default(0),
  rejected: integer("rejected").notNull().default(0),
  rateLimitRemaining: integer("rate_limit_remaining"),
  errors: jsonb("errors").notNull().default(sql`'[]'::jsonb`),
});

export const aiUsage = pgTable("ai_usage", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  ts: timestamp("ts", { withTimezone: true }).notNull().defaultNow(),
  job: text("job").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  costUsd: numeric("cost_usd", { precision: 10, scale: 5 }).notNull(),
  repoId: uuid("repo_id"),
});

export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  ts: timestamp("ts", { withTimezone: true }).notNull().defaultNow(),
  actorUserId: text("actor_user_id"),
  actorRole: text("actor_role"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  ip: inet("ip"),
  userAgent: text("user_agent"),
});

export type Repo = typeof repos.$inferSelect;
export type NewRepo = typeof repos.$inferInsert;
export type Video = typeof videos.$inferSelect;
export type NewVideo = typeof videos.$inferInsert;
export type Profile = typeof profiles.$inferSelect;
export type AdminMember = typeof adminMembers.$inferSelect;
export type Collection = typeof collections.$inferSelect;
export type RepoRequest = typeof repoRequests.$inferSelect;
export type SiteSetting = typeof siteSettings.$inferSelect;
