import { asc, eq, isNotNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { repos } from "@/server/db/schema";
import { withAudit } from "@/server/services/audit";
import { getSetting, setSetting } from "@/server/services/settings";
import { GLOBAL_DEFAULTS, type HomepageSettings } from "@/config/settings-defaults";
import { adminAudit, type AdminActor, type AdminMeta } from "@/server/services/admin/shared";

/** Homepage editor (spec section 12.3): hero copy, section order, staff picks. */

export type StaffPick = { id: string; owner: string; name: string; title: string | null; featuredRank: number | null };

export async function getHomepageAdmin(): Promise<{ settings: HomepageSettings; staffPicks: StaffPick[] }> {
  const [settings, picks] = await Promise.all([
    getSetting("homepage", GLOBAL_DEFAULTS.homepage),
    db
      .select({ id: repos.id, owner: repos.owner, name: repos.name, title: repos.title, featuredRank: repos.featuredRank })
      .from(repos)
      .where(isNotNull(repos.featuredRank))
      .orderBy(asc(repos.featuredRank)),
  ]);
  return { settings, staffPicks: picks.map((p) => ({ ...p })) };
}

export async function saveHomepage(
  actor: AdminActor,
  meta: AdminMeta,
  input: {
    heroHeadline?: string;
    heroSubline?: string;
    sections?: HomepageSettings["sections"];
    staffPicks?: { repoId: string; featuredRank: number }[];
  },
): Promise<HomepageSettings> {
  const current = await getSetting("homepage", GLOBAL_DEFAULTS.homepage);
  const next: HomepageSettings = {
    heroHeadline: input.heroHeadline !== undefined ? input.heroHeadline : current.heroHeadline,
    heroSubline: input.heroSubline !== undefined ? input.heroSubline : current.heroSubline,
    sections: input.sections ?? current.sections,
  };

  await withAudit(
    { ...adminAudit(actor, meta, "homepage.save", "site_settings", "homepage"), before: current, after: next },
    async () => {
      await setSetting("homepage", next, actor.user.id);
      if (input.staffPicks) {
        const ids = input.staffPicks.map((p) => p.repoId);
        // Clear ranks for repos that leave the staff picks, then apply new ranks.
        await db.update(repos).set({ featuredRank: null }).where(isNotNull(repos.featuredRank));
        if (ids.length > 0) {
          for (const pick of input.staffPicks) {
            await db.update(repos).set({ featuredRank: pick.featuredRank }).where(eq(repos.id, pick.repoId));
          }
        }
      }
    },
  );
  revalidatePath("/");
  return next;
}