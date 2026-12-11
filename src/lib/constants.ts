/** Shared limits, labels and enums (spec sections 4, 5, 8, 9). */

export const SITE_LIMITS = {
  listsPerUser: 50,
  itemsPerList: 200,
  guestFavorites: 200,
  newRequestsPerDay: 10,
  listsPerDay: 20,
  reportsPerDay: 10,
  favoritesMergeMax: 200,
  manualAddRepoMax: 50,
  bioMaxLength: 280,
  usernameMin: 3,
  usernameMax: 30,
  usernameCooldownDays: 30,
  listTitleMax: 80,
  listDescriptionMax: 280,
  listNoteMax: 200,
  taglineMax: 90,
  videoMaxBytes: 250 * 1024 * 1024,
  uploadBulkMaxFiles: 100,
  storyImageWidth: 1080,
  storyImageHeight: 1920,
  ogImageWidth: 1200,
  ogImageHeight: 630,
} as const;

export const DIFFICULTY = ["no_code", "copy_paste", "developer"] as const;
export type Difficulty = (typeof DIFFICULTY)[number];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  no_code: "No-code",
  copy_paste: "Copy-paste",
  developer: "Developer",
};

export const COST = ["free", "needs_api_key", "paid_service"] as const;
export type Cost = (typeof COST)[number];

export const COST_LABELS: Record<Cost, string> = {
  free: "Free",
  needs_api_key: "Needs an API key",
  paid_service: "Paid service",
};

export const PLATFORMS = ["web", "windows", "mac", "linux", "docker", "cli", "mobile"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const REPO_STATUS = [
  "candidate",
  "snoozed",
  "approved",
  "published",
  "hidden",
  "rejected",
  "delisted",
] as const;
export type RepoStatus = (typeof REPO_STATUS)[number];

export const VIDEO_STATUS = ["uploaded", "processing", "ready", "published", "failed", "archived"] as const;
export type VideoStatus = (typeof VIDEO_STATUS)[number];

/**
 * Marketing pipeline stages. A repo travels one direction, except for the two
 * `*_changes` states, which send work back for a rewrite with a comment.
 */
export const PIPELINE_STAGES = [
  "script_review",
  "script_changes",
  "script_approved",
  "video_pending",
  "video_review",
  "video_changes",
  "published",
  "failed",
] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const PIPELINE_STAGE_LABELS: Record<PipelineStage, string> = {
  script_review: "Script review",
  script_changes: "Script changes requested",
  script_approved: "Script approved",
  video_pending: "Video rendering",
  video_review: "Video review",
  video_changes: "Video changes requested",
  published: "Published",
  failed: "Failed",
};

export const ADMIN_ROLES = ["owner", "admin", "editor", "video_ops", "moderator", "analyst"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  owner: "Owner",
  admin: "Admin",
  editor: "Editor",
  video_ops: "Video ops",
  moderator: "Moderator",
  analyst: "Analyst",
};

export const EVENT_TYPES = [
  "repo_view",
  "play",
  "play_complete",
  "save",
  "unsave",
  "share",
  "open_github",
  "try_it",
  "search",
  "login",
  "list_create",
  "request_create",
  "feed_view",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const SHARE_CHANNELS = [
  "copy",
  "native",
  "x",
  "whatsapp",
  "reddit",
  "linkedin",
  "download",
  "embed",
  "link",
] as const;
export type ShareChannel = (typeof SHARE_CHANNELS)[number];

export const RATE_LIMITS = {
  anonymousRead: { points: 120, duration: 60 },
  events: { points: 60, duration: 60 },
  userMutation: { points: 60, duration: 60 },
  newRequest: { points: 10, duration: 86_400 },
  listCreate: { points: 20, duration: 86_400 },
  report: { points: 10, duration: 86_400 },
  adminApi: { points: 300, duration: 60 },
  authAttempt: { points: 20, duration: 60 },
} as const;

export const STORAGE_KEYS = {
  guestFavorites: "rr_guest_favs",
  anonId: "rr_anon",
  theme: "rr_theme",
  muted: "rr_muted",
  loginIntent: "rr_login_intent",
  feedSeen: "rr_feed_seen",
} as const;

export const VIDEO_KEYS = {
  play720: (id: string) => `videos/${id}/play_720.mp4`,
  play480: (id: string) => `videos/${id}/play_480.mp4`,
  preview: (id: string) => `videos/${id}/preview.mp4`,
  original: (id: string, ext: string) => `videos/${id}/original.${ext}`,
  poster: (id: string) => `videos/${id}/poster.webp`,
  posterSm: (id: string) => `videos/${id}/poster_sm.webp`,
  download: (id: string) => `videos/${id}/download.mp4`,
  captions: (id: string) => `videos/${id}/captions.vtt`,
  ogRepo: (id: string) => `og/repos/${id}.png`,
  ogList: (id: string) => `og/lists/${id}.png`,
  shareImageList: (id: string) => `share/lists/${id}.png`,
} as const;

export const LATEST_EVENT_FLUSH_MS = 5_000;
