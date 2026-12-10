import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/server/db";
import {
  adminInvites,
  authAccount,
  authUser,
  collections,
  events,
  favorites,
  listItems,
  lists,
  profiles,
  repos,
  requestVotes,
  siteSettings,
  videos,
} from "@/server/db/schema";
import { RESERVED_USERNAMES } from "@/config/reserved-slugs";
import { SITE_LIMITS } from "@/lib/constants";
import { forbidden, notFound } from "@/server/api/errors";
import { autoReportViolation } from "@/server/services/reports";

/**
 * Profiles (spec sections 5, 6, 7). Ownership is enforced here: a user may
 * only read/write their own profile; others see it only when is_public.
 */

export type PublicProfile = {
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  isPublic: boolean;
  joinedAt: Date;
};

export type OwnProfile = PublicProfile & {
  userId: string;
  email: string;
  status: "active" | "suspended" | "banned";
  usernameChangedAt: Date | null;
};

function toPublic(row: typeof profiles.$inferSelect): PublicProfile {
  return {
    username: row.username,
    displayName: row.displayName,
    bio: row.bio,
    avatarUrl: row.avatarUrl,
    isPublic: row.isPublic,
    joinedAt: row.createdAt,
  };
}

export async function getProfileByUsername(
  username: string,
  viewerUserId: string | null,
): Promise<(PublicProfile & { isOwner: boolean }) | null> {
  const rows = await db
    .select({ profile: profiles, userId: profiles.userId })
    .from(profiles)
    .where(sql`lower(${profiles.username}) = ${username.toLowerCase()}`)
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const isOwner = viewerUserId === row.userId;
  if (!row.profile.isPublic && !isOwner) return null;

  return {
    ...toPublic(row.profile),
    isOwner,
  };
}

export type ProfilePageData =
  | { status: "not_found" }
  | { status: "private" }
  | { status: "visible"; profile: PublicProfile & { isOwner: boolean; userId: string } };

/** Full profile-page resolution: not found vs private vs visible (spec 5). */
export async function getProfilePageData(
  username: string,
  viewerUserId: string | null,
): Promise<ProfilePageData> {
  const rows = await db
    .select({ profile: profiles, userId: profiles.userId })
    .from(profiles)
    .where(sql`lower(${profiles.username}) = ${username.toLowerCase()}`)
    .limit(1);
  const row = rows[0];
  if (!row) return { status: "not_found" };
  const isOwner = viewerUserId === row.userId;
  if (!row.profile.isPublic && !isOwner) return { status: "private" };
  return {
    status: "visible",
    profile: { ...toPublic(row.profile), isOwner, userId: row.userId },
  };
}

export async function getOwnProfile(userId: string): Promise<OwnProfile | null> {
  const rows = await db
    .select({
      profile: profiles,
      email: authUser.email,
    })
    .from(profiles)
    .innerJoin(authUser, eq(authUser.id, profiles.userId))
    .where(eq(profiles.userId, userId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    ...toPublic(row.profile),
    userId: row.profile.userId,
    email: row.email,
    status: row.profile.status,
    usernameChangedAt: row.profile.usernameChangedAt,
  };
}

export type ProfilePatch = {
  displayName?: string | null;
  bio?: string | null;
  username?: string;
  isPublic?: boolean;
};

/** Validate and apply a profile update. Username rules are enforced here. */
export async function updateProfile(userId: string, patch: ProfilePatch): Promise<OwnProfile> {
  const current = await getOwnProfile(userId);
  if (!current) throw notFound();

  const values: Partial<typeof profiles.$inferInsert> = {};

  if (patch.displayName !== undefined) {
    values.displayName = patch.displayName?.trim() || null;
  }
  if (patch.bio !== undefined) {
    const bio = patch.bio?.trim() || null;
    if (bio && bio.length > SITE_LIMITS.bioMaxLength) {
      throw forbidden(`Bio must be ${SITE_LIMITS.bioMaxLength} characters or fewer.`);
    }
    values.bio = bio;
  }
  if (patch.isPublic !== undefined) {
    values.isPublic = patch.isPublic;
  }
  if (patch.username !== undefined && patch.username !== current.username) {
    const username = patch.username.trim().toLowerCase();
    if (username.length < SITE_LIMITS.usernameMin || username.length > SITE_LIMITS.usernameMax) {
      throw forbidden(`Username must be ${SITE_LIMITS.usernameMin}–${SITE_LIMITS.usernameMax} characters.`);
    }
    if (!/^[a-z0-9-]+$/.test(username) || username.startsWith("-") || username.endsWith("-")) {
      throw forbidden("Username must use lowercase letters, numbers and hyphens only.");
    }
    if (RESERVED_USERNAMES.has(username)) {
      throw forbidden("That username is reserved.");
    }
    // Editable once every 30 days.
    const changedAt = current.usernameChangedAt;
    if (changedAt) {
      const elapsed = Date.now() - changedAt.getTime();
      const cooldownMs = SITE_LIMITS.usernameCooldownDays * 24 * 60 * 60 * 1000;
      if (elapsed < cooldownMs) {
        throw forbidden("Usernames can only be changed once every 30 days.");
      }
    }
    const existing = await db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(and(sql`lower(${profiles.username}) = ${username}`, sql`${profiles.userId} <> ${userId}`))
      .limit(1);
    if (existing.length > 0) throw forbidden("That username is already taken.");
    values.username = username;
    values.usernameChangedAt = new Date();
  }

  if (Object.keys(values).length === 0) {
    return (await getOwnProfile(userId))!;
  }

  await db
    .update(profiles)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(profiles.userId, userId));

  // Auto-file a report when user text trips the write-time rules.
  await autoReportViolation({
    reporterUserId: userId,
    targetType: "profile",
    targetId: userId,
    fields: [values.displayName ?? null, values.bio ?? null, values.username ?? null],
  });

  return (await getOwnProfile(userId))!;
}

/** Connected OAuth accounts for the settings page. */
export async function getConnectedAccounts(userId: string): Promise<string[]> {
  const rows = await db
    .select({ providerId: authAccount.providerId })
    .from(authAccount)
    .where(eq(authAccount.userId, userId));
  return rows.map((row) => row.providerId);
}

/** Unlink a provider, never the last one (spec section 5). */
export async function unlinkAccount(userId: string, provider: string): Promise<string[]> {
  if (provider !== "google" && provider !== "github") throw notFound("Unknown provider.");
  const accounts = await getConnectedAccounts(userId);
  if (!accounts.includes(provider)) throw notFound("That account is not linked.");
  if (accounts.length <= 1) throw forbidden("You must keep at least one connected account.");
  await db.delete(authAccount).where(and(eq(authAccount.userId, userId), eq(authAccount.providerId, provider)));
  return getConnectedAccounts(userId);
}

/**
 * Hard delete the account (spec section 5): profile, favorites, lists, list
 * items and request votes are removed; events and reports are anonymized.
 */
export async function deleteAccount(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    // Decrement save counters for each favorite before the cascade deletes them.
    const favs = await tx.select({ repoId: favorites.repoId }).from(favorites).where(eq(favorites.userId, userId));
    for (const fav of favs) {
      await tx
        .update(repos)
        .set({ saveCount: sql`greatest(0, ${repos.saveCount} - 1)` })
        .where(eq(repos.id, fav.repoId));
    }
    // Neutralize non-cascading references so the user row can be deleted.
    await tx.update(videos).set({ uploadedBy: null }).where(eq(videos.uploadedBy, userId));
    await tx.update(collections).set({ createdBy: null }).where(eq(collections.createdBy, userId));
    await tx.update(adminInvites).set({ invitedBy: null }).where(eq(adminInvites.invitedBy, userId));
    await tx.update(siteSettings).set({ updatedBy: null }).where(eq(siteSettings.updatedBy, userId));
    // Keep events but anonymize them.
    await tx.update(events).set({ userId: null }).where(eq(events.userId, userId));

    await tx.delete(authUser).where(eq(authUser.id, userId));
  });
}

/** Export the user's own data as JSON (spec section 5). */
export async function exportUserData(userId: string): Promise<unknown> {
  const [profile, accounts, favRows, listRows, voteRows] = await Promise.all([
    getOwnProfile(userId),
    getConnectedAccounts(userId),
    db.select().from(favorites).where(eq(favorites.userId, userId)),
    db.select().from(lists).where(eq(lists.userId, userId)),
    db.select().from(requestVotes).where(eq(requestVotes.userId, userId)),
  ]);

  const listIds = listRows.map((row) => row.id);
  const itemRows =
    listIds.length > 0
      ? await db.select().from(listItems).where(inArray(listItems.listId, listIds))
      : [];

  return {
    exportedAt: new Date().toISOString(),
    profile,
    connectedAccounts: accounts,
    favorites: favRows.map((f) => ({ repoId: f.repoId, createdAt: f.createdAt })),
    lists: listRows.map((row) => ({
      ...row,
      items: itemRows.filter((item) => item.listId === row.id),
    })),
    requestVotes: voteRows.map((v) => ({ requestId: v.requestId, createdAt: v.createdAt })),
  };
}
