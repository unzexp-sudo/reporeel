import { describe, expect, it } from "vitest";
import {
  assertHappyWanSpendPolicy,
  readHappyWanSpendPolicy,
} from "@/config/video-ai";
import {
  planRender,
  planToCompositionProps,
  videoTemplateSchema,
  libraryManifestSchema,
  type LibraryManifest,
  type VideoTemplate,
} from "@/server/video/planner";

const TEMPLATE: VideoTemplate = videoTemplateSchema.parse({
  id: "test-30s",
  version: 1,
  durationSeconds: 30,
  fps: 30,
  width: 1080,
  height: 1920,
  segments: [
    { id: "hook", role: "hook", layer: "plate", startSeconds: 0, endSeconds: 3 },
    { id: "beat", role: "beat", layer: "plate", startSeconds: 3, endSeconds: 9 },
    { id: "proof", role: "proof", layer: "screenshot", startSeconds: 9, endSeconds: 20 },
    { id: "cta", role: "cta", layer: "plate", startSeconds: 20, endSeconds: 30 },
  ],
  heroSlot: { segmentId: "hook", durationSeconds: 5 },
});

const LIBRARY: LibraryManifest = libraryManifestSchema.parse({
  version: 1,
  plates: [
    { id: "h1", role: "hook", durationSeconds: 5, loopFile: "ai-broll/h1.loop.mp4" },
    { id: "h2", role: "hook", durationSeconds: 5, loopFile: "ai-broll/h2.loop.mp4" },
    { id: "b1", role: "beat", durationSeconds: 5, loopFile: "ai-broll/b1.loop.mp4" },
    { id: "b2", role: "beat", durationSeconds: 5, loopFile: "ai-broll/b2.loop.mp4" },
    { id: "c1", role: "cta", durationSeconds: 5, loopFile: "ai-broll/c1.loop.mp4" },
  ],
});

const REPO = {
  owner: "Ollama",
  name: "Ollama",
  stars: 120_000,
  starsDelta7d: 900,
  featured: false,
};

describe("HappyWan spend policy (the cheap defaults)", () => {
  it("defaults to standard tier, 720P and 10s clips", () => {
    const policy = readHappyWanSpendPolicy({});
    expect(policy.model).toBe("happywan");
    expect(policy.resolution).toBe("720P");
    expect(policy.maxClipSeconds).toBe(10);
    expect(policy.allowOther).toBe(false);
  });

  it("rejects prime, 1080P and over-long clips", () => {
    expect(() =>
      assertHappyWanSpendPolicy({ model: "happywan-prime", resolution: "720P", durationSeconds: 5 }, readHappyWanSpendPolicy({})),
    ).toThrow(/standard/);
    expect(() =>
      assertHappyWanSpendPolicy({ resolution: "1080P", durationSeconds: 5 }, readHappyWanSpendPolicy({})),
    ).toThrow(/720P/);
    expect(() =>
      assertHappyWanSpendPolicy({ resolution: "720P", durationSeconds: 30 }, readHappyWanSpendPolicy({})),
    ).toThrow(/capped/);
  });

  it("allows an explicit exception via HAPPYWAN_ALLOW_OTHER", () => {
    expect(() =>
      assertHappyWanSpendPolicy(
        { model: "happywan-prime", resolution: "1080P", durationSeconds: 30 },
        readHappyWanSpendPolicy({ HAPPYWAN_ALLOW_OTHER: "true" }),
      ),
    ).not.toThrow();
  });

  it("honours env overrides for model and resolution", () => {
    const policy = readHappyWanSpendPolicy({ HAPPYWAN_MODEL: "happywan-prime", HAPPYWAN_RESOLUTION: "480P", HAPPYWAN_MAX_CLIP_SECONDS: "6" });
    expect(policy.model).toBe("happywan-prime");
    expect(policy.resolution).toBe("480P");
    expect(policy.maxClipSeconds).toBe(6);
  });
});

describe("template planner", () => {
  it("fills plate slots from the library and leaves screenshot slots alone", () => {
    const plan = planRender({ template: TEMPLATE, library: LIBRARY, repo: REPO });
    const byId = Object.fromEntries(plan.segments.map((segment) => [segment.id, segment]));
    expect(byId.hook.plateId).toBeTruthy();
    expect(byId.beat.plateId).toBeTruthy();
    expect(byId.proof.plateId).toBeNull();
    expect(byId.proof.layer).toBe("screenshot");
    expect(byId.cta.plateId).toBe("c1");
    expect(plan.cost.totalUsd).toBe(0);
    expect(plan.hero.enabled).toBe(false);
  });

  it("is deterministic for the same repo and template", () => {
    const first = planRender({ template: TEMPLATE, library: LIBRARY, repo: REPO });
    const second = planRender({ template: TEMPLATE, library: LIBRARY, repo: REPO });
    expect(first.segments.map((segment) => segment.plateId)).toEqual(second.segments.map((segment) => segment.plateId));
  });

  it("rotates to the least-used plate for the role", () => {
    const plan = planRender({
      template: TEMPLATE,
      library: LIBRARY,
      repo: REPO,
      usage: { h1: 12, h2: 3 },
    });
    const hook = plan.segments.find((segment) => segment.id === "hook");
    expect(hook?.plateId).toBe("h2");
    expect(plan.usageNext.h2).toBe(4);
  });

  it("never reuses the same plate twice inside one video when alternatives exist", () => {
    const plan = planRender({
      template: TEMPLATE,
      library: LIBRARY,
      repo: { ...REPO, owner: "Some", name: "Repo" },
      usage: { h1: 0, h2: 0, b1: 0, b2: 0, c1: 0 },
    });
    expect(new Set(plan.segments.map((segment) => segment.plateId).filter(Boolean)).size).toBeGreaterThan(1);
  });

  it("keeps hero shots off unless the caller opts in", () => {
    const plan = planRender({ template: TEMPLATE, library: LIBRARY, repo: REPO });
    expect(plan.hero.enabled).toBe(false);
    expect(plan.hero.reason).toMatch(/disabled/);
  });

  it("spends on a hero shot only for flagged repos and only within budget", () => {
    const plan = planRender({ template: TEMPLATE, library: LIBRARY, repo: REPO, allowHero: true, budgetUsd: 1.5 });
    // starsDelta7d 900 >= 500 threshold, so it qualifies; hook plate is replaced.
    expect(plan.hero.enabled).toBe(true);
    expect(plan.hero.costUsd).toBeCloseTo(0.5, 5);
    expect(plan.cost.totalUsd).toBeCloseTo(0.5, 5);
    expect(plan.cost.withinBudget).toBe(true);
    const hook = plan.segments.find((segment) => segment.id === "hook");
    expect(hook?.plateId).toBeNull();
    expect(plan.usageNext.h1).toBeUndefined();
    expect(plan.usageNext.h2).toBeUndefined();
  });

  it("drops the hero shot when it would break the budget", () => {
    const plan = planRender({ template: TEMPLATE, library: LIBRARY, repo: REPO, allowHero: true, budgetUsd: 0.25 });
    expect(plan.hero.enabled).toBe(false);
    expect(plan.hero.reason).toMatch(/budget/);
    expect(plan.cost.totalUsd).toBe(0);
  });

  it("does not spend on hero shots for ordinary repos", () => {
    const plan = planRender({
      template: TEMPLATE,
      library: LIBRARY,
      repo: { owner: "tiny", name: "tool", stars: 1200, starsDelta7d: 20 },
      allowHero: true,
      budgetUsd: 1.5,
    });
    expect(plan.hero.enabled).toBe(false);
    expect(plan.hero.reason).toMatch(/not a launch-tier/);
  });

  it("falls back to beat plates when a role has none and warns", () => {
    const partial = libraryManifestSchema.parse({
      plates: [{ id: "b1", role: "beat", durationSeconds: 5, loopFile: "ai-broll/b1.loop.mp4" }],
    });
    const plan = planRender({ template: TEMPLATE, library: partial, repo: REPO });
    const hook = plan.segments.find((segment) => segment.id === "hook");
    expect(hook?.plateId).toBe("b1");
    expect(plan.warnings.some((warning) => warning.includes('no "hook" plate'))).toBe(true);
  });

  it("warns about empty libraries and template gaps", () => {
    const plan = planRender({
      template: TEMPLATE,
      library: { plates: [] },
      repo: REPO,
    });
    expect(plan.warnings.some((warning) => warning.includes("no plate library"))).toBe(true);
    expect(plan.segments.every((segment) => segment.plateId === null)).toBe(true);
  });

  it("maps the plan to Remotion frames", () => {
    const plan = planRender({ template: TEMPLATE, library: LIBRARY, repo: REPO });
    const props = planToCompositionProps(plan);
    expect(props.segments.find((segment) => segment.id === "hook")).toMatchObject({ fromFrame: 0, toFrame: 90 });
    expect(props.segments.find((segment) => segment.id === "cta")).toMatchObject({ fromFrame: 600, toFrame: 900 });
  });
});
