import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { siteSettings } from "@/server/db/schema";
import { GLOBAL_DEFAULTS } from "@/config/settings-defaults";

/** site_settings access (spec section 8) with typed defaults. */
export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const rows = await db
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, key))
    .limit(1);
  if (!rows[0]) return fallback;
  return rows[0].value as T;
}

export async function setSetting(key: string, value: unknown, userId?: string): Promise<void> {
  await db
    .insert(siteSettings)
    .values({ key, value: value as never, updatedBy: userId ?? null })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { value: value as never, updatedBy: userId ?? null, updatedAt: new Date() },
    });
}

export async function getHomepageSettings() {
  return getSetting("homepage", GLOBAL_DEFAULTS.homepage);
}

export async function getIngestSettings() {
  return getSetting("ingest", GLOBAL_DEFAULTS.ingest);
}

export async function getFlags() {
  return getSetting("flags", GLOBAL_DEFAULTS.flags);
}

export async function getBrandOverrides() {
  return getSetting("brand_overrides", GLOBAL_DEFAULTS.brandOverrides);
}

/** Feature flags checked by pages before rendering an optional section. */
export async function isFlagEnabled(flag: keyof typeof GLOBAL_DEFAULTS.flags): Promise<boolean> {
  const flags = await getFlags();
  return Boolean(flags[flag]);
}
