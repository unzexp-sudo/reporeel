/**
 * Default values for the site_settings keys (spec section 8). The admin
 * Settings screen edits these; the defaults below are also what the seed script
 * writes on a fresh database.
 */

/**
 * Home rails. Phase 1 deliberately ships only two: the catalog is too small
 * for goals, collections, categories, staff picks and "newly added" to earn a
 * rail each. The remaining keys stay in the union so existing rows in
 * `site_settings` still parse; the home page ignores them.
 */
export type HomepageSectionKey =
  | "trending"
  | "top_rated"
  | "goals"
  | "staff_picks"
  | "new"
  | "collections"
  | "categories";

export type HomepageSection = {
  key: HomepageSectionKey;
  visible: boolean;
};

export type HomepageSettings = {
  heroHeadline: string;
  heroSubline: string;
  sections: HomepageSection[];
};

export type IngestSettings = {
  topics: string[];
  min_stars_search: number;
  min_stars_manual: number;
  pushed_within_days: number;
  pages_per_topic: number;
  max_new_candidates_per_run: number;
  auto_reject_below_score: number;
};

export type FlagsSettings = {
  feed_enabled: boolean;
  try_tab_enabled: boolean;
  requests_enabled: boolean;
  downloads_enabled: boolean;
  signups_enabled: boolean;
};

export type BrandOverrides = {
  tagline?: string;
  aboutCopy?: string;
};

export const DEFAULT_INGEST_TOPICS = [
  "llm",
  "chatgpt",
  "generative-ai",
  "ai-assistant",
  "ai-agents",
  "mcp",
  "ollama",
  "local-llm",
  "llama",
  "openai",
  "rag",
  "chatbot",
  "stable-diffusion",
  "text-to-image",
  "image-generation",
  "text-to-video",
  "video-generation",
  "text-to-speech",
  "speech-to-text",
  "whisper",
  "voice-cloning",
  "music-generation",
  "ai-art",
  "upscaling",
  "background-removal",
  "ocr",
  "transcription",
  "translation",
  "summarization",
  "coding-assistant",
  "automation",
  "no-code",
];

export const GLOBAL_DEFAULTS = {
  homepage: {
    heroHeadline: "",
    heroSubline: "",
    sections: [
      { key: "trending", visible: true },
      { key: "top_rated", visible: true },
    ],
  } as HomepageSettings,
  ingest: {
    topics: DEFAULT_INGEST_TOPICS,
    min_stars_search: 1500,
    min_stars_manual: 0,
    pushed_within_days: 180,
    pages_per_topic: 5,
    max_new_candidates_per_run: 600,
    auto_reject_below_score: 3.0,
  } as IngestSettings,
  flags: {
    feed_enabled: true,
    try_tab_enabled: true,
    requests_enabled: true,
    downloads_enabled: true,
    signups_enabled: true,
  } as FlagsSettings,
  brandOverrides: {} as BrandOverrides,
} as const;
