"use client";

import { SITE_LIMITS, STORAGE_KEYS } from "@/lib/constants";

/**
 * Guest favorites (spec section 6). Signed-out visitors can Save up to
 * 200 repo ids in localStorage under "rr_guest_favs". On sign-in the client
 * POSTs them to /api/favorites/merge and clears the key.
 */
const KEY = STORAGE_KEYS.guestFavorites;
const MAX = SITE_LIMITS.guestFavorites;

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((value): value is string => typeof value === "string" && value.length > 0 && value.length <= 100)
      .slice(0, MAX);
  } catch {
    return [];
  }
}

function write(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX)));
  } catch {
    // Storage can be unavailable in private browsing modes; saving is best-effort.
  }
}

export function getGuestFavorites(): string[] {
  return read();
}

export function hasGuestFavorite(repoId: string): boolean {
  return read().includes(repoId);
}

/** Add a repo id, deduped and capped at the guest limit. Returns the new list. */
export function saveGuestFavorite(repoId: string): string[] {
  const current = read().filter((id) => id !== repoId);
  const next = [repoId, ...current].slice(0, MAX);
  write(next);
  return next;
}

/** Remove a repo id. Returns the new list. */
export function removeGuestFavorite(repoId: string): string[] {
  const next = read().filter((id) => id !== repoId);
  write(next);
  return next;
}

/** Toggle a repo id. Returns the new state and list. */
export function toggleGuestFavorite(repoId: string): { saved: boolean; ids: string[] } {
  const saved = hasGuestFavorite(repoId);
  const ids = saved ? removeGuestFavorite(repoId) : saveGuestFavorite(repoId);
  return { saved: !saved, ids };
}

export function clearGuestFavorites(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
