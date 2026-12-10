import { describe, it, expect } from "vitest";
import {
  RESERVED_SLUGS,
  RESERVED_USERNAMES,
  isReservedSlug,
} from "@/config/reserved-slugs";
import {
  SITE_LIMITS,
  DIFFICULTY_LABELS,
  COST_LABELS,
  VIDEO_KEYS,
  EVENT_TYPES,
} from "@/lib/constants";

describe("reserved slugs (spec section 5)", () => {
  const expected = [
    "admin", "api", "explore", "feed", "search", "collections", "goal",
    "category", "u", "lists", "saved", "request", "settings", "about",
    "legal", "embed", "login", "logout", "r", "_next",
  ];

  it("contains every spec-listed reserved segment", () => {
    for (const slug of expected) {
      expect(RESERVED_SLUGS, slug).toContain(slug);
    }
  });

  it("matches case-insensitively", () => {
    expect(isReservedSlug("Admin")).toBe(true);
    expect(isReservedSlug("EXPLORE")).toBe(true);
    expect(isReservedSlug("octocat")).toBe(false);
  });

  it("keeps reserved usernames as a superset of reserved slugs", () => {
    for (const slug of RESERVED_SLUGS) {
      expect(RESERVED_USERNAMES.has(slug), slug).toBe(true);
    }
    for (const name of ["me", "root", "administrator", "reporeel", "support"]) {
      expect(RESERVED_USERNAMES.has(name), name).toBe(true);
    }
  });
});

describe("site limits match the spec", () => {
  it("locks the launch-critical numbers", () => {
    expect(SITE_LIMITS.listsPerUser).toBe(50);
    expect(SITE_LIMITS.itemsPerList).toBe(200);
    expect(SITE_LIMITS.guestFavorites).toBe(200);
    expect(SITE_LIMITS.newRequestsPerDay).toBe(10);
    expect(SITE_LIMITS.usernameMin).toBe(3);
    expect(SITE_LIMITS.usernameMax).toBe(30);
    expect(SITE_LIMITS.taglineMax).toBe(90);
    expect(SITE_LIMITS.videoMaxBytes).toBe(250 * 1024 * 1024);
    expect(SITE_LIMITS.storyImageWidth).toBe(1080);
    expect(SITE_LIMITS.storyImageHeight).toBe(1920);
  });
});

describe("labels and key builders", () => {
  it("provides human labels for every enum value", () => {
    expect(DIFFICULTY_LABELS.no_code).toBe("No-code");
    expect(DIFFICULTY_LABELS.copy_paste).toBe("Copy-paste");
    expect(DIFFICULTY_LABELS.developer).toBe("Developer");
    expect(COST_LABELS.free).toBe("Free");
    expect(COST_LABELS.needs_api_key).toBe("Needs an API key");
    expect(COST_LABELS.paid_service).toBe("Paid service");
  });

  it("builds rendition keys under videos/{id}/", () => {
    expect(VIDEO_KEYS.play720("abc")).toBe("videos/abc/play_720.mp4");
    expect(VIDEO_KEYS.posterSm("abc")).toBe("videos/abc/poster_sm.webp");
    expect(VIDEO_KEYS.download("abc")).toBe("videos/abc/download.mp4");
  });

  it("defines the analytics event vocabulary", () => {
    for (const type of ["repo_view", "play", "play_complete", "save", "share", "request_create"]) {
      expect(EVENT_TYPES, type).toContain(type);
    }
  });
});
