/**
 * Every brand string lives here (spec section 3). RepoReel is a working
 * codename; change it in one place.
 */
export const brand = {
  name: "RepoReel",
  tagline: "Understand any AI tool in 25 seconds.",
  subline:
    "Short vertical videos that explain the best open-source AI projects, so you can pick one and start using it today.",
  description:
    "RepoReel explains popular open-source AI projects as short vertical videos, so non-developers can discover, understand and start using them.",
  domain: "reporeel.app",
  twitterHandle: "@reporeel",
  notAffiliated: "Not affiliated with GitHub, Inc.",
  accent: "#6D5EF5",
  searchPlaceholder: "Search tools or paste a GitHub link",
  watermarkOpacity: 0.7,
  watermarkWidthPercent: 0.18,
} as const;

export type Brand = typeof brand;
