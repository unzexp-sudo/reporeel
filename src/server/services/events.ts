import { z } from "zod";
import { db } from "@/server/db";
import { events } from "@/server/db/schema";
import { EVENT_TYPES, SHARE_CHANNELS, type EventType, type ShareChannel } from "@/lib/constants";

/**
 * Analytics events (spec section 9). Events are append-only rows with no
 * personal data beyond user_id and anon_id. Props are validated per type and
 * sanitized so nothing unexpected is stored.
 */

export const eventInputSchema = z.object({
  type: z.enum(EVENT_TYPES),
  repoId: z.string().uuid().nullish(),
  props: z.record(z.string(), z.unknown()).optional(),
  referrer: z.string().max(500).optional(),
  utm: z.record(z.string(), z.string()).optional(),
});
export type EventInput = z.infer<typeof eventInputSchema>;

/** Per-type prop whitelist (spec section 9: validate props per type). */
const PROP_KEYS: Record<EventType, readonly string[]> = {
  repo_view: [],
  play: ["durationMs", "videoId"],
  play_complete: ["durationMs", "videoId", "progress"],
  save: [],
  unsave: [],
  share: ["channel"],
  open_github: [],
  try_it: [],
  search: ["queryLength"],
  login: ["provider"],
  list_create: ["listId"],
  request_create: [],
  feed_view: [],
};

/** Sanitize and validate props for a single event type. */
export function sanitizeProps(type: EventType, props: Record<string, unknown> | undefined): Record<string, unknown> {
  const allowed = PROP_KEYS[type];
  const out: Record<string, unknown> = {};
  if (!props) return out;
  for (const key of allowed) {
    if (!(key in props)) continue;
    const value = props[key];
    if (type === "share" && key === "channel") {
      if (typeof value === "string" && (SHARE_CHANNELS as readonly string[]).includes(value)) {
        out.channel = value;
      }
      continue;
    }
    if (type === "search" && key === "queryLength") {
      if (typeof value === "number" && Number.isFinite(value)) {
        out.queryLength = Math.max(0, Math.min(1000, Math.round(value)));
      }
      continue;
    }
    if (typeof value === "string" && value.length <= 100) out[key] = value;
    else if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
  }
  return out;
}

export type EventRow = {
  type: EventType;
  repoId?: string | null;
  userId?: string | null;
  anonId?: string | null;
  props?: Record<string, unknown>;
  referrer?: string | null;
  utm?: Record<string, string> | null;
};

/** Insert sanitized event rows (called after bot filtering in the route). */
export async function writeEvents(rows: EventRow[]): Promise<void> {
  if (rows.length === 0) return;
  await db.insert(events).values(
    rows.map((row) => ({
      type: row.type,
      repoId: row.repoId ?? null,
      userId: row.userId ?? null,
      anonId: row.anonId ?? null,
      props: (row.props ?? {}) as never,
      referrer: row.referrer ?? null,
      utm: (row.utm ?? null) as never,
    })),
  );
}

/** Share event helper used by the watermarked download route. */
export async function recordShareEvent(input: {
  channel: ShareChannel;
  repoId?: string | null;
  videoId?: string | null;
  userId?: string | null;
  anonId?: string | null;
  referrer?: string | null;
}): Promise<void> {
  await db.insert(events).values({
    type: "share",
    repoId: input.repoId ?? null,
    userId: input.userId ?? null,
    anonId: input.anonId ?? null,
    props: { channel: input.channel, ...(input.videoId ? { videoId: input.videoId } : {}) } as never,
    referrer: input.referrer ?? null,
  });
}

/** Known bots are dropped by user agent (spec section 9). */
const BOT_UA =
  /bot|crawler|spider|slurp|headless|facebookexternalhit|twitterbot|whatsapp|telegrambot|pinterest|linkedinbot|bytespider|petalbot|bingpreview|googlebot|applebot|duckduckbot|baiduspider|yandex|semrush|ahrefs|uptimerobot|monitor/i;

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return BOT_UA.test(userAgent);
}
