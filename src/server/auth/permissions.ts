import type { AdminRole } from "@/lib/constants";

/**
 * Capability matrix (spec section 7). The server is always the authority; the
 * admin UI only hides what a role cannot use.
 */
export const CAPABILITIES = [
  "dashboard.read",
  "queue.triage",
  "catalog.edit",
  "catalog.publish",
  "video.manage",
  "video.publish",
  "pipeline.manage",
  "collections.edit",
  "homepage.edit",
  "requests.manage",
  "reports.handle",
  "users.read",
  "users.moderate",
  "users.delete",
  "jobs.read",
  "jobs.run",
  "settings.edit",
  "team.manage",
  "audit.read",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

export const ROLE_CAPABILITIES: Record<AdminRole, readonly Capability[]> = {
  owner: CAPABILITIES,
  admin: [
    "dashboard.read",
    "queue.triage",
    "catalog.edit",
    "catalog.publish",
    "video.manage",
    "video.publish",
    "pipeline.manage",
    "collections.edit",
    "homepage.edit",
    "requests.manage",
    "reports.handle",
    "users.read",
    "users.moderate",
    "users.delete",
    "jobs.read",
    "jobs.run",
    "settings.edit",
    "audit.read",
  ],
  editor: [
    "dashboard.read",
    "queue.triage",
    "catalog.edit",
    "catalog.publish",
    "video.publish",
    "pipeline.manage",
    "collections.edit",
    "homepage.edit",
    "requests.manage",
  ],
  video_ops: ["dashboard.read", "video.manage", "video.publish", "pipeline.manage", "jobs.read", "jobs.run"],
  moderator: [
    "dashboard.read",
    "requests.manage",
    "reports.handle",
    "users.read",
    "users.moderate",
  ],
  analyst: ["dashboard.read", "jobs.read", "audit.read"],
};

export function can(role: AdminRole | null | undefined, capability: Capability): boolean {
  if (!role) return false;
  return ROLE_CAPABILITIES[role].includes(capability);
}

/** Capabilities that require a fresh TOTP challenge (spec section 12.1). */
export const STEP_UP_CAPABILITIES: readonly Capability[] = [
  "users.delete",
  "team.manage",
  "settings.edit",
  "catalog.publish",
];

/** Actions that additionally require step-up regardless of capability. */
export const STEP_UP_ACTIONS = [
  "user.delete",
  "team.change_role",
  "repo.delist",
  "settings.edit",
  "bulk.over_50",
] as const;
