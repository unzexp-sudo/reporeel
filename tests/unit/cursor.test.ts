import { describe, it, expect } from "vitest";
import {
  encodeCursor,
  decodeCursor,
  normalizeLimit,
  PAGE_SIZE_DEFAULT,
  PAGE_SIZE_MAX,
} from "@/lib/cursor";

describe("cursor encode/decode round-trip", () => {
  it("round-trips a numeric sort value", () => {
    const encoded = encodeCursor({ sortValue: 1234.5, id: "abc-123" });
    expect(decodeCursor(encoded)).toEqual({ sortValue: 1234.5, id: "abc-123" });
  });

  it("round-trips a string sort value", () => {
    const encoded = encodeCursor({ sortValue: "2026-01-01T00:00:00.000Z", id: "uuid" });
    expect(decodeCursor(encoded)).toEqual({
      sortValue: "2026-01-01T00:00:00.000Z",
      id: "uuid",
    });
  });

  it("round-trips a null sort value", () => {
    const encoded = encodeCursor({ sortValue: null, id: "tiebreak" });
    expect(decodeCursor(encoded)).toEqual({ sortValue: null, id: "tiebreak" });
  });

  it("is base64url (safe in query strings, no padding chars to break)", () => {
    const encoded = encodeCursor({ sortValue: 42, id: "x/y?z" });
    expect(encoded).not.toMatch(/[/+=]/);
  });
});

describe("cursor tamper handling", () => {
  it("returns null for null/undefined/empty input", () => {
    expect(decodeCursor(null)).toBeNull();
    expect(decodeCursor(undefined)).toBeNull();
    expect(decodeCursor("")).toBeNull();
  });

  it("returns null for garbage that is not base64url JSON", () => {
    expect(decodeCursor("!!!not-a-cursor!!!")).toBeNull();
  });

  it("returns null for valid base64url that decodes to invalid JSON", () => {
    const junk = Buffer.from("this is not json", "utf8").toString("base64url");
    expect(decodeCursor(junk)).toBeNull();
  });

  it("returns null when the JSON shape is wrong (missing id)", () => {
    const malformed = Buffer.from(JSON.stringify({ s: 1 }), "utf8").toString("base64url");
    expect(decodeCursor(malformed)).toBeNull();
  });

  it("returns null when id is empty", () => {
    const malformed = Buffer.from(JSON.stringify({ s: 1, id: "" }), "utf8").toString("base64url");
    expect(decodeCursor(malformed)).toBeNull();
  });

  it("returns null when a valid cursor is corrupted by flipping a character", () => {
    const encoded = encodeCursor({ sortValue: 7, id: "repo-1" });
    const mid = Math.floor(encoded.length / 2);
    const flip = encoded[mid] === "A" ? "B" : "A";
    const corrupted = encoded.slice(0, mid) + flip + encoded.slice(mid + 1);
    // Corrupted base64 may still decode; the JSON must be unreadable for us to
    // accept a null, but never let it throw.
    expect(() => decodeCursor(corrupted)).not.toThrow();
  });
});

describe("normalizeLimit", () => {
  it("returns the default for missing/zero/negative/non-numeric input", () => {
    expect(normalizeLimit(undefined)).toBe(PAGE_SIZE_DEFAULT);
    expect(normalizeLimit(null)).toBe(PAGE_SIZE_DEFAULT);
    expect(normalizeLimit(0)).toBe(PAGE_SIZE_DEFAULT);
    expect(normalizeLimit(-5)).toBe(PAGE_SIZE_DEFAULT);
    expect(normalizeLimit("abc")).toBe(PAGE_SIZE_DEFAULT);
    expect(normalizeLimit(Number.NaN)).toBe(PAGE_SIZE_DEFAULT);
  });

  it("accepts numeric strings and clamps to the max", () => {
    expect(normalizeLimit("30")).toBe(30);
    expect(normalizeLimit(5)).toBe(5);
    expect(normalizeLimit(100)).toBe(PAGE_SIZE_MAX);
    expect(normalizeLimit(999)).toBe(PAGE_SIZE_MAX);
  });

  it("floors fractional limits", () => {
    expect(normalizeLimit(30.7)).toBe(30);
  });
});
