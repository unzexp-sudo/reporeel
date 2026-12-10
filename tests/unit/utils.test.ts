import { describe, it, expect } from "vitest";
import {
  formatCount,
  formatDuration,
  formatBytes,
  slugify,
  truncate,
  initials,
  seededShuffle,
  hashString,
  clamp,
} from "@/lib/utils";

describe("formatCount", () => {
  it("formats thousands and millions", () => {
    expect(formatCount(1234)).toBe("1.2k");
    expect(formatCount(1200000)).toBe("1.2m");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(0)).toBe("0");
    expect(formatCount(-1500)).toBe("-1.5k");
  });

  it("handles non-finite values", () => {
    expect(formatCount(Number.NaN)).toBe("0");
    expect(formatCount(Number.POSITIVE_INFINITY)).toBe("0");
  });
});

describe("formatDuration", () => {
  it("formats millis as m:ss", () => {
    expect(formatDuration(125000)).toBe("2:05");
    expect(formatDuration(60000)).toBe("1:00");
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(undefined)).toBe("0:00");
    expect(formatDuration(-5)).toBe("0:00");
  });
});

describe("formatBytes", () => {
  it("formats common sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1024 * 1024)).toBe("1.0 MB");
    expect(formatBytes(undefined)).toBe("0 B");
  });
});

describe("slugify", () => {
  it("lowercases and strips punctuation and accents", () => {
    expect(slugify("Hello, World!")).toBe("hello-world");
    expect(slugify("Café Déjà Vu")).toBe("cafe-deja-vu");
  });

  it("trims leading/trailing hyphens and respects max length", () => {
    expect(slugify("  --trim--  ")).toBe("trim");
    expect(slugify("a".repeat(100), 10)).toBe("a".repeat(10));
  });
});

describe("truncate", () => {
  it("adds an ellipsis only when needed", () => {
    expect(truncate("hello", 3)).toBe("he…");
    expect(truncate("hi", 3)).toBe("hi");
  });
});

describe("initials", () => {
  it("takes first and last word initials", () => {
    expect(initials("John Smith")).toBe("JS");
    expect(initials("Madonna")).toBe("MA");
    expect(initials("John")).toBe("JO");
    expect(initials("   ")).toBe("");
  });
});

describe("seededShuffle", () => {
  const items = Array.from({ length: 20 }, (_, index) => index);

  it("is deterministic for the same seed", () => {
    expect(seededShuffle(items, 42)).toEqual(seededShuffle(items, 42));
  });

  it("preserves the exact set of elements", () => {
    const shuffled = seededShuffle(items, 7);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
  });

  it("does not mutate the input array", () => {
    const snapshot = [...items];
    seededShuffle(items, 7);
    expect(items).toEqual(snapshot);
  });

  it("differs between seeds for a large list", () => {
    const a = seededShuffle(items, 1);
    const b = seededShuffle(items, 2);
    expect(a).not.toEqual(b);
  });
});

describe("hashString and clamp", () => {
  it("is stable and order-independent enough for session shuffles", () => {
    expect(hashString("hello")).toBe(hashString("hello"));
    expect(hashString("hello")).not.toBe(hashString("world"));
  });

  it("clamps into range", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });
});
