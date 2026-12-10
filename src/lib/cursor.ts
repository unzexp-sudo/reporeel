import { z } from "zod";

/**
 * Opaque keyset cursor (spec section 9): base64url of `{ s, id }` where `s` is
 * the sort value (ISO timestamp, number or string) and `id` breaks ties.
 */
const cursorSchema = z.object({
  s: z.union([z.string(), z.number(), z.null()]),
  id: z.string().min(1),
});

export type Cursor = { sortValue: string | number | null; id: string };

export function encodeCursor(cursor: Cursor): string {
  const payload = JSON.stringify({ s: cursor.sortValue, id: cursor.id });
  return Buffer.from(payload, "utf8").toString("base64url");
}

export function decodeCursor(raw: string | null | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const json = Buffer.from(raw, "base64url").toString("utf8");
    const parsed = cursorSchema.safeParse(JSON.parse(json));
    if (!parsed.success) return null;
    return { sortValue: parsed.data.s, id: parsed.data.id };
  } catch {
    return null;
  }
}

export const PAGE_SIZE_DEFAULT = 24;
export const PAGE_SIZE_MAX = 60;

export function normalizeLimit(input: number | string | null | undefined): number {
  const numeric = typeof input === "string" ? Number.parseInt(input, 10) : input;
  if (!numeric || Number.isNaN(numeric) || numeric <= 0) return PAGE_SIZE_DEFAULT;
  return Math.min(Math.floor(numeric), PAGE_SIZE_MAX);
}
