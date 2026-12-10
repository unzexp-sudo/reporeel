import { count, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db";
import {
  adminInvites,
  adminMembers,
  authUser,
  profiles,
} from "@/server/db/schema";
import { conflict, unprocessable } from "@/server/api/errors";
import { withAudit } from "@/server/services/audit";
import { clearFailedAttempts } from "@/server/auth/admin-mfa";
import type { AdminRole } from "@/lib/constants";
import { adminAudit, type AdminActor, type AdminMeta } from "@/server/services/admin/shared";

/**
 * Team administration (spec section 7/12.3): members, invites, role changes and
 * MFA resets. At least one Owner must always exist.
 */

export type TeamMember = {
  userId: string;
  email: string;
  name: string | null;
  username: string | null;
  role: AdminRole;
  mfaEnrolled: boolean;
  lastSignInAt: Date | null;
  createdAt: Date;
};

export type TeamInvite = {
  id: string;
  email: string;
  role: AdminRole;
  invitedBy: string | null;
  createdAt: Date;
};

export async function listTeam(): Promise<{ members: TeamMember[]; invites: TeamInvite[] }> {
  const [memberRows, inviteRows] = await Promise.all([
    db
      .select({
        userId: adminMembers.userId,
        role: adminMembers.role,
        mfaEnrolledAt: adminMembers.totpEnrolledAt,
        createdAt: adminMembers.createdAt,
        email: authUser.email,
        name: authUser.name,
        username: profiles.username,
        lastSignInAt: sql<Date | null>`(select max(s.updated_at) from auth_session s where s.user_id = ${adminMembers.userId})`,
      })
      .from(adminMembers)
      .innerJoin(authUser, eq(authUser.id, adminMembers.userId))
      .leftJoin(profiles, eq(profiles.userId, adminMembers.userId))
      .orderBy(desc(adminMembers.createdAt)),
    db
      .select({
        id: adminInvites.id,
        email: adminInvites.email,
        role: adminInvites.role,
        invitedBy: authUser.email,
        createdAt: adminInvites.createdAt,
      })
      .from(adminInvites)
      .leftJoin(authUser, eq(authUser.id, adminInvites.invitedBy))
      .where(isNull(adminInvites.acceptedAt))
      .orderBy(desc(adminInvites.createdAt)),
  ]);

  return {
    members: memberRows.map((row) => ({
      userId: row.userId,
      email: row.email,
      name: row.name,
      username: row.username,
      role: row.role,
      mfaEnrolled: Boolean(row.mfaEnrolledAt),
      lastSignInAt: row.lastSignInAt,
      createdAt: row.createdAt,
    })),
    invites: inviteRows.map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role,
      invitedBy: row.invitedBy,
      createdAt: row.createdAt,
    })),
  };
}

async function ownerCount(): Promise<number> {
  const rows = await db
    .select({ n: count() })
    .from(adminMembers)
    .where(eq(adminMembers.role, "owner"));
  return rows[0]?.n ?? 0;
}

async function assertNotLastOwner(userId: string, newRole: AdminRole | null): Promise<void> {
  const rows = await db
    .select({ role: adminMembers.role })
    .from(adminMembers)
    .where(eq(adminMembers.userId, userId))
    .limit(1);
  const current = rows[0];
  if (!current || current.role !== "owner") return;
  if (newRole === "owner") return;
  const owners = await ownerCount();
  if (owners <= 1) {
    throw unprocessable("At least one Owner must always exist.");
  }
}

export async function createInvite(
  actor: AdminActor,
  meta: AdminMeta,
  email: string,
  role: AdminRole,
): Promise<TeamInvite> {
  const result = await withAudit(
    { ...adminAudit(actor, meta, "team.invite", "admin_invite", null), after: { email, role } },
    async () => {
      try {
        return await db
          .insert(adminInvites)
          .values({ email: email.trim().toLowerCase(), role, invitedBy: actor.user.id })
          .returning({ id: adminInvites.id, createdAt: adminInvites.createdAt });
      } catch (error) {
        if (String(error).includes("admin_invites_open_uq")) {
          throw conflict("An open invite already exists for that email.");
        }
        throw error;
      }
    },
  );
  const row = result[0]!;
  return { id: row.id, email, role, invitedBy: actor.user.id, createdAt: row.createdAt };
}

export async function deleteInvite(actor: AdminActor, meta: AdminMeta, inviteId: string): Promise<void> {
  await withAudit(
    { ...adminAudit(actor, meta, "team.invite.revoke", "admin_invite", inviteId), before: { id: inviteId } },
    async () => {
      await db.delete(adminInvites).where(eq(adminInvites.id, inviteId));
    },
  );
}

export async function changeRole(
  actor: AdminActor,
  meta: AdminMeta,
  userId: string,
  role: AdminRole,
): Promise<void> {
  const before = await db
    .select({ role: adminMembers.role })
    .from(adminMembers)
    .where(eq(adminMembers.userId, userId))
    .limit(1);
  if (!before[0]) throw unprocessable("That team member does not exist.");
  await assertNotLastOwner(userId, role);
  await withAudit(
    {
      ...adminAudit(actor, meta, "team.change_role", "admin_member", userId),
      before: { role: before[0].role },
      after: { role },
    },
    async () => {
      await db.update(adminMembers).set({ role }).where(eq(adminMembers.userId, userId));
    },
  );
}

export async function revokeMember(actor: AdminActor, meta: AdminMeta, userId: string): Promise<void> {
  const before = await db
    .select({ role: adminMembers.role })
    .from(adminMembers)
    .where(eq(adminMembers.userId, userId))
    .limit(1);
  if (!before[0]) throw unprocessable("That team member does not exist.");
  await assertNotLastOwner(userId, null);
  await withAudit(
    {
      ...adminAudit(actor, meta, "team.revoke", "admin_member", userId),
      before: { role: before[0].role },
    },
    async () => {
      await db.delete(adminMembers).where(eq(adminMembers.userId, userId));
    },
  );
}

export async function resetMfa(
  actor: AdminActor,
  meta: AdminMeta,
  userId: string,
): Promise<void> {
  const rows = await db
    .select({ userId: adminMembers.userId })
    .from(adminMembers)
    .where(eq(adminMembers.userId, userId))
    .limit(1);
  if (!rows[0]) throw unprocessable("That team member does not exist.");
  await withAudit(
    { ...adminAudit(actor, meta, "team.reset_mfa", "admin_member", userId) },
    async () => {
      await db
        .update(adminMembers)
        .set({ totpSecretEnc: null, totpEnrolledAt: null, recoveryCodesHash: [] })
        .where(eq(adminMembers.userId, userId));
      await clearFailedAttempts(userId);
    },
  );
}
