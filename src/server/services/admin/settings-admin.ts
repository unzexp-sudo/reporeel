import { eq, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { categories, curatedSources, goals } from "@/server/db/schema";
import { withAudit } from "@/server/services/audit";
import { getSetting, setSetting } from "@/server/services/settings";
import { GLOBAL_DEFAULTS } from "@/config/settings-defaults";
import { env } from "@/lib/env";
import { adminAudit, type AdminActor, type AdminMeta } from "@/server/services/admin/shared";

/** Settings editor (spec section 12.3): taxonomy, ingest, flags, brand, alerts. */

export async function getAdminSettings() {
  const [categoryRows, goalRows, ingest, flags, brand, alerts, sources] = await Promise.all([
    db.select().from(categories).orderBy(sql`${categories.sort}`),
    db.select().from(goals).orderBy(sql`${goals.sort}`),
    getSetting("ingest", GLOBAL_DEFAULTS.ingest),
    getSetting("flags", GLOBAL_DEFAULTS.flags),
    getSetting("brand_overrides", GLOBAL_DEFAULTS.brandOverrides),
    getSetting("alerts", { webhookUrl: "" }),
    db.select().from(curatedSources).orderBy(sql`${curatedSources.id}`),
  ]);
  const raw = alerts.webhookUrl || env().ALERT_WEBHOOK_URL || "";
  const masked = raw.length > 4 ? "••••" + raw.slice(-4) : raw ? "••••" : "";
  return {
    taxonomy: { categories: categoryRows, goals: goalRows },
    ingest: { ...ingest, curatedSources: sources },
    flags,
    brand,
    alerts: { webhookUrlMasked: masked, hasWebhook: raw.length > 0 },
  };
}

export async function saveTaxonomy(
  actor: AdminActor,
  meta: AdminMeta,
  input: {
    categories: { id?: number; slug: string; name: string; description?: string; icon?: string; color?: string; sort: number; isActive: boolean }[];
    goals: { id?: number; slug: string; name: string; emoji?: string; description?: string; sort: number; isActive: boolean }[];
  },
): Promise<{ categories: number; goals: number }> {
  await withAudit(
    { ...adminAudit(actor, meta, "settings.taxonomy", "taxonomy", null), after: { categories: input.categories.length, goals: input.goals.length } },
    async () => {
      for (const category of input.categories) {
        if (category.id) {
          await db
            .update(categories)
            .set({ slug: category.slug, name: category.name, description: category.description ?? null, icon: category.icon ?? null, color: category.color ?? null, sort: category.sort, isActive: category.isActive })
            .where(eq(categories.id, category.id));
        } else {
          await db
            .insert(categories)
            .values({ slug: category.slug, name: category.name, description: category.description ?? null, icon: category.icon ?? null, color: category.color ?? null, sort: category.sort, isActive: category.isActive })
            .onConflictDoNothing();
        }
      }
      for (const goal of input.goals) {
        if (goal.id) {
          await db
            .update(goals)
            .set({ slug: goal.slug, name: goal.name, emoji: goal.emoji ?? null, description: goal.description ?? null, sort: goal.sort, isActive: goal.isActive })
            .where(eq(goals.id, goal.id));
        } else {
          await db
            .insert(goals)
            .values({ slug: goal.slug, name: goal.name, emoji: goal.emoji ?? null, description: goal.description ?? null, sort: goal.sort, isActive: goal.isActive })
            .onConflictDoNothing();
        }
      }
    },
  );
  return { categories: input.categories.length, goals: input.goals.length };
}

export async function saveIngest(
  actor: AdminActor,
  meta: AdminMeta,
  input: {
    topics?: string[];
    min_stars_search?: number;
    min_stars_manual?: number;
    pushed_within_days?: number;
    pages_per_topic?: number;
    max_new_candidates_per_run?: number;
    auto_reject_below_score?: number;
    curatedSources?: { id?: number; url: string; isEnabled: boolean }[];
  },
): Promise<void> {
  const current = await getSetting("ingest", GLOBAL_DEFAULTS.ingest);
  const next = {
    topics: input.topics ?? current.topics,
    min_stars_search: input.min_stars_search ?? current.min_stars_search,
    min_stars_manual: input.min_stars_manual ?? current.min_stars_manual,
    pushed_within_days: input.pushed_within_days ?? current.pushed_within_days,
    pages_per_topic: input.pages_per_topic ?? current.pages_per_topic,
    max_new_candidates_per_run: input.max_new_candidates_per_run ?? current.max_new_candidates_per_run,
    auto_reject_below_score: input.auto_reject_below_score ?? current.auto_reject_below_score,
  };
  await withAudit(
    { ...adminAudit(actor, meta, "settings.ingest", "site_settings", "ingest"), after: next },
    async () => {
      await setSetting("ingest", next, actor.user.id);
      if (input.curatedSources) {
        for (const source of input.curatedSources) {
          if (source.id) {
            await db.update(curatedSources).set({ url: source.url, isEnabled: source.isEnabled }).where(eq(curatedSources.id, source.id));
          } else {
            await db.insert(curatedSources).values({ url: source.url, kind: "awesome_list", isEnabled: source.isEnabled }).onConflictDoNothing();
          }
        }
      }
    },
  );
}

export async function saveFlags(
  actor: AdminActor,
  meta: AdminMeta,
  input: Record<string, boolean>,
): Promise<void> {
  const current = await getSetting("flags", GLOBAL_DEFAULTS.flags);
  const next = { ...current, ...input };
  await withAudit(
    { ...adminAudit(actor, meta, "settings.flags", "site_settings", "flags"), before: current, after: next },
    async () => {
      await setSetting("flags", next, actor.user.id);
    },
  );
}

export async function saveBrand(
  actor: AdminActor,
  meta: AdminMeta,
  input: { tagline?: string; aboutCopy?: string },
): Promise<void> {
  const current = await getSetting("brand_overrides", GLOBAL_DEFAULTS.brandOverrides);
  const next = { ...current, ...input };
  await withAudit(
    { ...adminAudit(actor, meta, "settings.brand", "site_settings", "brand_overrides"), before: current, after: next },
    async () => {
      await setSetting("brand_overrides", next, actor.user.id);
    },
  );
}

export async function saveAlerts(actor: AdminActor, meta: AdminMeta, webhookUrl: string): Promise<void> {
  await withAudit(
    { ...adminAudit(actor, meta, "settings.alerts", "site_settings", "alerts"), after: { masked: webhookUrl ? webhookUrl.slice(-4) : "" } },
    async () => {
      await setSetting("alerts", { webhookUrl }, actor.user.id);
    },
  );
}

export async function sendTestAlert(): Promise<{ ok: boolean; status?: number }> {
  const stored = await getSetting("alerts", { webhookUrl: "" });
  const url = stored.webhookUrl || env().ALERT_WEBHOOK_URL || "";
  if (!url) return { ok: false };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "RepoReel admin test alert." }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false };
  }
}