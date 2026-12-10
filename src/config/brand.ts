/**
 * Every brand string lives here (spec section 3). RepoReel is a working
 * codename; change it in one place.
 */
export const brand = {
  name: "RepoReel",
  // The non-breaking space keeps "60 seconds" together so the hero wraps as a
  // two-line lockup ("GitHub repos explained in" / "60 seconds or less.")
  // instead of orphaning the numeral at the end of the first line.
  tagline: "GitHub repos explained in 60\u00A0seconds or less.",
  subline:
    "Short vertical videos that show you what each open-source AI project does, so you can pick one and start using it today.",
  description:
    "RepoReel explains open-source AI tools in 60-second vertical videos, so non-developers can discover, understand and start using them.",
  domain: "reporeel.app",
  twitterHandle: "@reporeel",
  notAffiliated: "Not affiliated with GitHub, Inc.",
  accent: "#6D5EF5",
  searchPlaceholder: "Search tools or paste a GitHub link",
  watermarkOpacity: 0.7,
  watermarkWidthPercent: 0.18,
} as const;

export type Brand = typeof brand;
