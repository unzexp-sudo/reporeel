import { headers } from "next/headers";
import { eq, sql } from "drizzle-orm";
import { getAuth } from "@/server/auth/auth";
import { db } from "@/server/db";
import { adminMembers, profiles } from "@/server/db/schema";
import { ApiError, forbidden, notFound, unauthorized } from "@/server/api/errors";
import { can, type Capability, STEP_UP_CAPABILITIES } from "@/server/auth/permissions";
import { hasStepUp, isMfaVerified, isLockedOut } from "@/server/auth/admin-mfa";
import { env } from "@/lib/env";
import type { AdminRole } from "@/lib/constants";

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
};

export type CurrentUser = SessionUser & {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isPublic: boolean;
  status: "active" | "suspended" | "banned";
};

export type AdminContext = {
  user: CurrentUser;
  sessionId: string;
  role: AdminRole;
};

/** Optional auth: returns null when signed out. */
export async function getSession(): Promise<{ sessionId: string; user: SessionUser } | null> {
  try {
    const result = await getAuth().api.getSession({ headers: await headers() });
    if (!result?.user) return null;
    return {
      sessionId: result.session.id,
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name ?? null,
        image: result.user.image ?? null,
      },
    };
  } catch {
    return null;
  }
}

/** Session user joined with the profile row. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;
  const rows = await db
    .select({
      userId: profiles.userId,
      username: profiles.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      isPublic: profiles.isPublic,
      status: profiles.status,
      email: sql<string>`(select email from auth_user where id = ${profiles.userId})`,
    })
    .from(profiles)
    .where(eq(profiles.userId, session.user.id))
    .limit(1);

  const profile = rows[0];
  if (!profile) return null;
  return {
    ...session.user,
    email: profile.email,
    username: profile.username,
    displayName: profile.displayName,
    avatarUrl: profile.avatarUrl ?? session.user.image,
    isPublic: profile.isPublic,
    status: profile.status,
  };
}

/** Throw 401 unless signed in with an active profile. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  if (user.status !== "active") throw forbidden("This account is not active.");
  return user;
}

export type AdminLookup = {
  sessionId: string;
  userId: string;
  role: AdminRole;
  totpEnrolled: boolean;
};

/**
 * Break-glass promotion. Any signed-in account whose email is listed in
 * ADMIN_BOOTSTRAP_OWNERS becomes an Owner the next time an admin surface is
 * loaded — not only at first sign-up. Without this, a deploy that shipped
 * before the owner created an account could never be administered, because the
 * sign-up hook runs exactly once and only for brand-new users.
 */
async function promoteBootstrapOwner(userId: string, email: string): Promise<boolean> {
  const allowed = env().ADMIN_BOOTSTRAP_OWNERS.map((value) => value.toLowerCase());
  if (!allowed.includes(email.trim().toLowerCase())) return false;
  await db.insert(adminMembers).values({ userId, role: "owner" }).onConflictDoNothing();
  return true;
}

/** Admin membership without capability checks (used by the MFA enrollment flow). */
export async function getAdminMembership(): Promise<AdminLookup | null> {
  const session = await getSession();
  if (!session) return null;
  const rows = await db
    .select({
      role: adminMembers.role,
      totpEnrolledAt: adminMembers.totpEnrolledAt,
    })
    .from(adminMembers)
    .where(eq(adminMembers.userId, session.user.id))
    .limit(1);
  const member = rows[0];
  if (!member) {
    const promoted = await promoteBootstrapOwner(session.user.id, session.user.email);
    if (!promoted) return null;
    return {
      sessionId: session.sessionId,
      userId: session.user.id,
      role: "owner",
      totpEnrolled: false,
    };
  }
  return {
    sessionId: session.sessionId,
    userId: session.user.id,
    role: member.role,
    totpEnrolled: Boolean(member.totpEnrolledAt),
  };
}

/**
 * Admin guard (spec 7/12.1). Non-members receive 404 so the panel is not
 * advertised. Members must have a live TOTP-verified session flag.
 */
export async function requireAdmin(
  capability: Capability,
  options?: { allowUnverifiedMfa?: boolean; requireStepUp?: boolean },
): Promise<AdminContext> {
  const membership = await getAdminMembership();
  if (!membership) throw notFound();
  if (!can(membership.role, capability)) throw forbiddionGuard(capability);

  if (!options?.allowUnverifiedMfa) {
    if (!membership.totpEnrolled) {
      throw new ApiError(403, "mfa_enrollment_required", "Set up two-factor authentication to continue.");
    }
    if (await isLockedOut(membership.userId)) {
      throw new ApiError(403, "mfa_locked", "Too many attempts. Try again in 15 minutes.");
    }
    if (!(await isMfaVerified(membership.sessionId))) {
      throw new ApiError(403, "mfa_required", "Enter your authenticator code to continue.");
    }
  }

  const wantsStepUp = options?.requireStepUp || STEP_UP_CAPABILITIES.includes(capability);
  if (wantsStepUp && !(await hasStepUp(membership.sessionId))) {
    throw new ApiError(403, "step_up_required", "Confirm with a fresh authenticator code.");
  }

  const user = await requireUser();
  return { user, sessionId: membership.sessionId, role: membership.role };
}

function forbiddionGuard(capability: Capability): ApiError {
  return new ApiError(403, "forbidden", `Your role cannot perform ${capability}.`);
}

/** Non-throwing variant for layout rendering decisions. */
export async function getAdminContext(): Promise<AdminContext | null> {
  try {
    const membership = await getAdminMembership();
    if (!membership) return null;
    if (!(await isMfaVerified(membership.sessionId))) return null;
    const user = await getCurrentUser();
    if (!user) return null;
    return { user, sessionId: membership.sessionId, role: membership.role };
  } catch {
    return null;
  }
}

export async function requireProfileOwner(username: string): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.username.toLowerCase() !== username.toLowerCase()) throw notFound();
  return user;
}
