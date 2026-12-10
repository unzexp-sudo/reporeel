import { describe, it, expect } from "vitest";
import { usernameSchema, slugSchema } from "@/lib/validators/common";
import {
  exploreFilterSchema,
  repoDecisionSchema,
  howToStepsSchema,
  howToStepSchema,
  repoEditorialPatchSchema,
} from "@/lib/validators/repo";

describe("usernameSchema", () => {
  const valid = ["abc", "a-b-c", "user123", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"]; // 30 chars
  const invalid = [
    "ab", // too short (min 3)
    "-abc", // leading hyphen
    "abc-", // trailing hyphen
    "ABC", // uppercase
    "a_b", // underscore
    "a.b", // dot
    "a".repeat(31), // too long
    "a b", // space
  ];

  it("accepts valid usernames", () => {
    for (const value of valid) {
      expect(usernameSchema.safeParse(value).success, value).toBe(true);
    }
  });

  it("rejects invalid usernames", () => {
    for (const value of invalid) {
      expect(usernameSchema.safeParse(value).success, value).toBe(false);
    }
  });
});

describe("slugSchema", () => {
  it("accepts lowercase kebab-case", () => {
    expect(slugSchema.safeParse("open-source-ai").success).toBe(true);
    expect(slugSchema.safeParse("a1-b2").success).toBe(true);
  });

  it("rejects uppercase, underscores, dots and empty", () => {
    expect(slugSchema.safeParse("OpenSource").success).toBe(false);
    expect(slugSchema.safeParse("under_score").success).toBe(false);
    expect(slugSchema.safeParse("a.b").success).toBe(false);
    expect(slugSchema.safeParse("").success).toBe(false);
    expect(slugSchema.safeParse("a".repeat(81)).success).toBe(false);
  });
});

describe("exploreFilterSchema", () => {
  it("applies documented defaults", () => {
    const parsed = exploreFilterSchema.parse({});
    expect(parsed.tab).toBe("trending");
    expect(parsed.window).toBe("all");
    expect(parsed.gpu).toBe("any");
    expect(parsed.license).toBe("any");
  });

  it("coerces a single multi-select value into a one-item array", () => {
    const parsed = exploreFilterSchema.parse({ difficulty: "no_code" });
    expect(parsed.difficulty).toEqual(["no_code"]);
  });

  it("keeps array multi-select values", () => {
    const parsed = exploreFilterSchema.parse({ cost: ["free", "needs_api_key"] });
    expect(parsed.cost).toEqual(["free", "needs_api_key"]);
  });

  it("rejects an unknown tab or sort", () => {
    expect(exploreFilterSchema.safeParse({ tab: "bogus" }).success).toBe(false);
    expect(exploreFilterSchema.safeParse({ sort: "bogus" }).success).toBe(false);
  });
});

describe("howToStepsSchema", () => {
  it("accepts up to 10 steps", () => {
    const steps = Array.from({ length: 10 }, (_, index) => ({ title: `step ${index}`, body: "body" }));
    expect(howToStepsSchema.safeParse(steps).success).toBe(true);
  });

  it("rejects more than 10 steps", () => {
    const steps = Array.from({ length: 11 }, (_, index) => ({ title: `step ${index}`, body: "body" }));
    expect(howToStepsSchema.safeParse(steps).success).toBe(false);
  });

  it("rejects a step with an empty title or body", () => {
    expect(howToStepSchema.safeParse({ title: "", body: "x" }).success).toBe(false);
    expect(howToStepSchema.safeParse({ title: "x", body: "" }).success).toBe(false);
  });
});

describe("repoDecisionSchema", () => {
  it("accepts each decision action", () => {
    for (const action of ["approve", "reject", "snooze", "hide", "publish", "delist", "resync", "regenerate-ai", "mark-duplicate"] as const) {
      expect(repoDecisionSchema.safeParse({ action }).success, action).toBe(true);
    }
  });

  it("requires snoozeDays for snooze", () => {
    expect(repoDecisionSchema.safeParse({ action: "snooze" }).success).toBe(true);
    expect(repoDecisionSchema.safeParse({ action: "snooze", snoozeDays: 14 }).success).toBe(false);
    expect(repoDecisionSchema.safeParse({ action: "snooze", snoozeDays: 7 }).success).toBe(true);
  });

  it("rejects an unknown action", () => {
    expect(repoDecisionSchema.safeParse({ action: "banish" }).success).toBe(false);
  });
});

describe("repoEditorialPatchSchema", () => {
  it("enforces the tagline length", () => {
    expect(repoEditorialPatchSchema.safeParse({ tagline: "a".repeat(91) }).success).toBe(false);
    expect(repoEditorialPatchSchema.safeParse({ tagline: "a".repeat(90) }).success).toBe(true);
  });

  it("rejects a non-URL demo link", () => {
    expect(repoEditorialPatchSchema.safeParse({ demoUrl: "not a url" }).success).toBe(false);
    expect(repoEditorialPatchSchema.safeParse({ demoUrl: "https://example.com" }).success).toBe(true);
  });
});
