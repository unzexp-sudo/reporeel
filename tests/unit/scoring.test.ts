import { describe, it, expect } from "vitest";
import {
  AI_SCORE_WEIGHTS,
  computeAiScore,
  popularityScore,
  momentumScore,
  usabilityScore,
} from "@/server/ai/scoring";

/** AI scoring formula (spec §11), locked to the single source in scoring.ts. */
describe("AI scoring helpers (spec §11)", () => {
  it("weights sum to 1", () => {
    const w = AI_SCORE_WEIGHTS;
    expect(w.consumerAppeal + w.visualDemo + w.popularity + w.momentum + w.usability).toBeCloseTo(1, 10);
  });

  it("popularityScore = min(1, log10(stars)/5)", () => {
    expect(popularityScore(1)).toBeCloseTo(0, 10);
    expect(popularityScore(1000)).toBeCloseTo(0.6, 10);
    expect(popularityScore(100000)).toBeCloseTo(1, 10);
    expect(popularityScore(0)).toBeCloseTo(0, 10); // clamped to >= 1 star
  });

  it("momentumScore = min(1, log10(1 + delta)/4)", () => {
    expect(momentumScore(0)).toBeCloseTo(0, 10);
    expect(momentumScore(999)).toBeCloseTo(0.75, 10);
    expect(momentumScore(9999)).toBeCloseTo(1, 10);
    expect(momentumScore(-5)).toBeCloseTo(0, 10); // negative delta clamped
  });

  it("usabilityScore steps 1 / 0.5 / 0", () => {
    expect(usabilityScore({ isEndUserTool: true, hasInstaller: true, hasDocker: false, hasDemo: false })).toBe(1);
    expect(usabilityScore({ isEndUserTool: true, hasInstaller: false, hasDocker: true, hasDemo: false })).toBe(1);
    expect(usabilityScore({ isEndUserTool: true, hasInstaller: false, hasDocker: false, hasDemo: true })).toBe(1);
    expect(usabilityScore({ isEndUserTool: true, hasInstaller: false, hasDocker: false, hasDemo: false })).toBe(0.5);
    expect(usabilityScore({ isEndUserTool: false, hasInstaller: true, hasDocker: true, hasDemo: true })).toBe(0);
  });
});

describe("computeAiScore (spec §11)", () => {
  it("scores a perfect candidate 10 and an empty candidate 0", () => {
    expect(computeAiScore({ consumerAppeal: 10, visualDemoPotential: 10, popularity: 1, momentum: 1, usability: 1 })).toBe(10);
    expect(computeAiScore({ consumerAppeal: 0, visualDemoPotential: 0, popularity: 0, momentum: 0, usability: 0 })).toBe(0);
  });

  it("matches the documented expected table (composed from helpers)", () => {
    const popularity = popularityScore(1000);
    const momentum = momentumScore(0);
    const usability = usabilityScore({ isEndUserTool: true, hasInstaller: false, hasDocker: false, hasDemo: false });
    const expected = 10 * (0.3 * 0.5 + 0.25 * 0.8 + 0.2 * popularity + 0.15 * momentum + 0.1 * usability);
    expect(
      computeAiScore({ consumerAppeal: 5, visualDemoPotential: 8, popularity, momentum, usability }),
    ).toBeCloseTo(expected, 2);
  });
});
