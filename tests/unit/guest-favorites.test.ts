// @vitest-environment jsdom
import { beforeEach, describe, it, expect } from "vitest";
import {
  getGuestFavorites,
  saveGuestFavorite,
  removeGuestFavorite,
  toggleGuestFavorite,
  clearGuestFavorites,
  hasGuestFavorite,
} from "@/lib/guest-favorites";

/** Guest favourites (spec §6), locked to the localStorage client helper. */
describe("guest favourites (spec §6)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts empty", () => {
    expect(getGuestFavorites()).toEqual([]);
  });

  it("saves, dedupes and keeps most-recent first", () => {
    expect(saveGuestFavorite("a")).toEqual(["a"]);
    expect(saveGuestFavorite("b")).toEqual(["b", "a"]);
    expect(saveGuestFavorite("a")).toEqual(["a", "b"]); // moved to front, no duplicate
    expect(hasGuestFavorite("a")).toBe(true);
  });

  it("caps at the guest limit of 200", () => {
    for (let index = 0; index < 250; index += 1) {
      saveGuestFavorite("id-" + index);
    }
    expect(getGuestFavorites()).toHaveLength(200);
  });

  it("removes and toggles", () => {
    saveGuestFavorite("a");
    expect(removeGuestFavorite("a")).toEqual([]);
    expect(toggleGuestFavorite("a")).toEqual({ saved: true, ids: ["a"] });
    expect(toggleGuestFavorite("a")).toEqual({ saved: false, ids: [] });
  });

  it("clears", () => {
    saveGuestFavorite("a");
    clearGuestFavorites();
    expect(getGuestFavorites()).toEqual([]);
  });
});
