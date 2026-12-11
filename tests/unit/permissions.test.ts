import { describe, it, expect } from "vitest";
import {
  can,
  CAPABILITIES,
  ROLE_CAPABILITIES,
  STEP_UP_CAPABILITIES,
  STEP_UP_ACTIONS,
  type Capability,
} from "@/server/auth/permissions";
import type { AdminRole } from "@/lib/constants";

/**
 * Locked capability matrix (spec section 7). Every capability x role cell is
 * asserted so an accidental grant or removal fails the build.
 */
const MATRIX: Record<AdminRole, readonly Capability[]> = {
  owner: [
    "dashboard.read", "queue.triage", "catalog.edit", "catalog.publish",
    "video.manage", "video.publish", "pipeline.manage", "collections.edit", "homepage.edit",
    "requests.manage", "reports.handle", "users.read", "users.moderate",
    "users.delete", "jobs.read", "jobs.run", "settings.edit", "team.manage",
    "audit.read",
  ],
  admin: [
    "dashboard.read", "queue.triage", "catalog.edit", "catalog.publish",
    "video.manage", "video.publish", "pipeline.manage", "collections.edit", "homepage.edit",
    "requests.manage", "reports.handle", "users.read", "users.moderate",
    "users.delete", "jobs.read", "jobs.run", "settings.edit", "audit.read",
  ],
  editor: [
    "dashboard.read", "queue.triage", "catalog.edit", "catalog.publish",
    "video.publish", "pipeline.manage", "collections.edit", "homepage.edit", "requests.manage",
  ],
  video_ops: ["dashboard.read", "video.manage", "video.publish", "pipeline.manage", "jobs.read", "jobs.run"],
  moderator: ["dashboard.read", "requests.manage", "reports.handle", "users.read", "users.moderate"],
  analyst: ["dashboard.read", "jobs.read", "audit.read"],
};

describe("permission matrix (spec section 7)", () => {
  it("asserts every capability x role cell", () => {
    const roles = Object.keys(MATRIX) as AdminRole[];
    for (const role of roles) {
      for (const capability of CAPABILITIES) {
        const expected = MATRIX[role].includes(capability);
        expect(can(role, capability), `${role} -> ${capability}`).toBe(expected);
      }
    }
  });

  it("grants the owner every capability", () => {
    expect(ROLE_CAPABILITIES.owner).toEqual([...CAPABILITIES]);
  });

  it("never grants team.manage below owner", () => {
    for (const role of ["admin", "editor", "video_ops", "moderator", "analyst"] as AdminRole[]) {
      expect(can(role, "team.manage"), role).toBe(false);
    }
  });

  it("denies every capability for a missing or unknown role", () => {
    for (const capability of CAPABILITIES) {
      expect(can(null, capability)).toBe(false);
      expect(can(undefined, capability)).toBe(false);
    }
  });

  it("keeps every capability reachable by at least one role", () => {
    for (const capability of CAPABILITIES) {
      const roles = Object.keys(MATRIX) as AdminRole[];
      const reachable = roles.some((role) => can(role, capability));
      expect(reachable, capability).toBe(true);
    }
  });
});

describe("step-up capabilities and actions (spec section 12.1)", () => {
  it("requires fresh TOTP for the four privileged capabilities", () => {
    expect([...STEP_UP_CAPABILITIES]).toEqual([
      "users.delete",
      "team.manage",
      "settings.edit",
      "catalog.publish",
    ]);
  });

  it("lists the step-up actions", () => {
    expect(STEP_UP_ACTIONS).toContain("user.delete");
    expect(STEP_UP_ACTIONS).toContain("team.change_role");
    expect(STEP_UP_ACTIONS).toContain("repo.delist");
    expect(STEP_UP_ACTIONS).toContain("settings.edit");
    expect(STEP_UP_ACTIONS).toContain("bulk.over_50");
  });
});
