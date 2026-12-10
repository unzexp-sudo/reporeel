import { describe, it, expect } from "vitest";
import {
  TRENDING_WEIGHTS,
  percentRank,
  computeTrendingScore,
} from "@/server/services/trending";

/** Trending formula (spec §8), locked to the single source in trending.ts. */
describe("trending formula (spec §8)", () => {
  it("weights sum to 1", () => {
    const w = TRENDING_WEIGHTS;
    expect(w.stars7d + w.stars1d + w.views7d + w.saves7d).toBeCloseTo(1, 10);
  });

  it("percentRank maps values to [0,1] ranks", () => {
    expect(percentRank([1, 2, 3])).toEqual([0, 0.5, 1]);
    expect(percentRank([3, 2, 1])).toEqual([1, 0.5, 0]);
    expect(percentRank([5, 5, 5])).toEqual([0, 0, 0]); // ties share the lowest rank
    expect(percentRank([10])).toEqual([0]); // a single value has rank 0
    expect(percentRank([])).toEqual([]);
  });

  it("blends the four percent-ranks", () => {
    expect(
      computeTrendingScore({ starsDelta7d: 1, starsDelta1d: 1, views7d: 1, saves7d: 1 }),
    ).toBeCloseTo(1, 10);
    expect(
      computeTrendingScore({ starsDelta7d: 0, starsDelta1d: 0, views7d: 0, saves7d: 0 }),
    ).toBe(0);
  });

  it("scores higher 7-day star growth above lower, all else equal", () => {
    const baseline = { starsDelta1d: 0, views7d: 0, saves7d: 0 };
    const high = computeTrendingScore({ ...baseline, starsDelta7d: 1 });
    const low = computeTrendingScore({ ...baseline, starsDelta7d: 0 });
    expect(high).toBeGreaterThan(low);
  });
});
