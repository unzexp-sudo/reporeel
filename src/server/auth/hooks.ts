import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { adminInvites, adminMembers, profiles } from "@/server/db/schema";
import { env } from "@/lib/env";
import { RESERVED_USERNAMES } from "@/config/reserved-slugs";
import { slugify } from "@/lib/utils";

type AuthUserLike = {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
};

function baseUsername(user: AuthUserLike): string {
  const fromEmail = user.email.split("@")[0] ?? "";
  const candidate = slugify(user.name ?? "") || slugify(fromEmail) || "user";
  const trimmed = candidate.slice(0, 24).replace(/-+$/g, "") || "user";
  return trimmed.length < 3 ? `${trimmed}user`.slice(0, 30) : trimmed;
}

async function uniqueUsername(user: AuthUserLike): Promise<string> {
  const base = baseUsername(user);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate =
      attempt === 0 && !RESERVED_USERNAMES.has(base)
        ? base
        : `${base.slice(0, 26)}-${Math.random().toString(36).slice(2, 6)}`;
    if (RESERVED_USERNAMES.has(candidate)) continue;
    const existing = await db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(sql`lower(${profiles.username}) = ${candidate.toLowerCase()}`)
      .limit(1);
    if (existing.length === 0) return candidate;
  }
  return `${base.slice(0, 22)}-${Date.now().toString(36).slice(-5)}`;
}

/** First sign-in: create the profile row (spec section 6). */
export async function ensureProfile(user: AuthUserLike): Promise<void> {
  const existing = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .limit(1);
  if (existing.length > 0) return;

  const username = await uniqueUsername(user);
  await db
    .insert(profiles)
    .values({
      userId: user.id,
      username,
      displayName: user.name ?? username,
      avatarUrl: user.image ?? null,
      isPublic: false,
    })
    .onConflictDoNothing();
}

/**
 * ADMIN_BOOTSTRAP_OWNERS or an open invite promote the new user (spec 6/7).
 * Runs after the profile insert so /admin has everything it needs.
 */
export async function applyAdminBootstrap(user: AuthUserLike): Promise<void> {
  const email = user.email.trim().toLowerCase();
  if (!email) return;

  const alreadyAdmin = await db
    .select({ userId: adminMembers.userId })
    .from(adminMembers)
    .where(eq(adminMembers.userId, user.id))
    .limit(1);
  if (alreadyAdmin.length > 0) return;

  if (env().ADMIN_BOOTSTRAP_OWNERS.map((e) => e.toLowerCase()).includes(email)) {
    await db
      .insert(adminMembers)
      .values({ userId: user.id, role: "owner" })
      .onConflictDoNothing();
    return;
  }

  const invite = await db
    .select()
    .from(adminInvites)
    .where(and(sql`lower(${adminInvites.email}) = ${email}`, isNull(adminInvites.acceptedAt)))
    .limit(1);
  const openInvite = invite[0];
  if (!openInvite) return;

  await db.insert(adminMembers).values({ userId: user.id, role: openInvite.role }).onConflictDoNothing();
  await db
    .update(adminInvites)
    .set({ acceptedAt: new Date() })
    .where(eq(adminInvites.id, openInvite.id));
}

export async function onUserCreated(user: AuthUserLike): Promise<void> {
  try {
    await ensureProfile(user);
    await applyAdminBootstrap(user);
  } catch (error) {
    console.error("[auth] post-signup hook failed", error);
  }
}
