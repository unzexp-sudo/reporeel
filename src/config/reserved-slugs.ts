/**
 * Reserved first path segments (spec section 5). They are never treated as a
 * GitHub owner; a repo whose owner collides is served at /r/{owner}/{repo}.
 */
export const RESERVED_SLUGS = [
  "admin",
  "api",
  "explore",
  "feed",
  "search",
  "collections",
  "goal",
  "category",
  "u",
  "lists",
  "saved",
  "request",
  "settings",
  "about",
  "legal",
  "embed",
  "login",
  "logout",
  "r",
  "_next",
] as const;

export const RESERVED_SLUG_SET: ReadonlySet<string> = new Set(RESERVED_SLUGS);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUG_SET.has(slug.toLowerCase());
}

/** Usernames must not collide with reserved segments or route words. */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  ...RESERVED_SLUGS,
  "me",
  "you",
  "system",
  "support",
  "help",
  "team",
  "staff",
  "moderator",
  "administrator",
  "root",
  "reporeel",
  "index",
]);
