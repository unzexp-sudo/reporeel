import { and, count, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/server/db";
import {
  adminMembers,
  authSession,
  authUser,
  lists,
  profiles,
  repoRequests,
  reports,
  repos,
} from "@/server/db/schema";
import { notFound, unprocessable } from "@/server/api/errors";
import { withAudit } from "@/server/services/audit";
import { normalizeLimit } from "@/lib/cursor";
import { sendJob } from "@/server/jobs/queue";
import {
  adminAudit,
  ilikePattern,
  nextCursor,
  type AdminActor,
  type AdminMeta,
  type Page,
} from "@/server/services/admin/shared";

/** Community administration (spec section 12.3): requests, reports, users. */

/* ------------------------------- requests ------------------------------- */

export type RequestAdmin = {
  id: string;
  githubFullName: string;
  status: string;
  voteCount: number;
  declineReason: string | null;
  createdAt: Date;
};

export async function listRequests(query: { cursor?: string; limit?: number | string; status?: string; q?: string }): Promise<Page<RequestAdmin>> {
  const limit = normalizeLimit(query.limit);
  const conditions = [];
  if (query.status) conditions.push(eq(repoRequests.status, query.status as never));
  const term = query.q?.trim();
  if (term) {
    const like = ilikePattern(term);
    conditions.push(sql`${repoRequests.githubFullName} ilike ${like}`);
  }
  const rows = await db
    .select({
      id: repoRequests.id,
      githubFullName: repoRequests.githubFullName,
      status: repoRequests.status,
      voteCount: repoRequests.voteCount,
      declineReason: repoRequests.declineReason,
      createdAt: repoRequests.createdAt,
    })
    .from(repoRequests)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(repoRequests.voteCount), desc(repoRequests.createdAt))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return { items: page.map((row) => ({ ...row })), nextCursor: nextCursor(last, hasMore, last ? last.voteCount : null) };
}

export async function acceptRequest(actor: AdminActor, meta: AdminMeta, id: string): Promise<void> {
  const rows = await db.select().from(repoRequests).where(eq(repoRequests.id, id)).limit(1);
  const request = rows[0];
  if (!request) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "request.accept", "repo_request", id), before: { status: request.status }, after: { status: "accepted" } },
    async () => {
      await db.update(repoRequests).set({ status: "accepted" }).where(eq(repoRequests.id, id));
      await sendJob("ingest.manual", { urls: ["https://github.com/" + request.githubFullName] });
    },
  );
}

export async function declineRequest(actor: AdminActor, meta: AdminMeta, id: string, reason?: string): Promise<void> {
  const rows = await db.select().from(repoRequests).where(eq(repoRequests.id, id)).limit(1);
  const request = rows[0];
  if (!request) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "request.decline", "repo_request", id), before: { status: request.status }, after: { status: "declined", reason } },
    async () => {
      await db.update(repoRequests).set({ status: "declined", declineReason: reason ?? null }).where(eq(repoRequests.id, id));
    },
  );
}

export async function mergeRequest(actor: AdminActor, meta: AdminMeta, id: string, targetRequestId: string): Promise<void> {
  if (id === targetRequestId) throw unprocessable("Cannot merge a request into itself.");
  const [rows, targetRows] = await Promise.all([
    db.select().from(repoRequests).where(eq(repoRequests.id, id)).limit(1),
    db.select().from(repoRequests).where(eq(repoRequests.id, targetRequestId)).limit(1),
  ]);
  const request = rows[0];
  const target = targetRows[0];
  if (!request || !target) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "request.merge", "repo_request", id), before: { status: request.status, votes: request.voteCount }, after: { mergedInto: target.githubFullName } },
    async () => {
      await db
        .update(repoRequests)
        .set({ status: "declined", declineReason: "Merged into " + target.githubFullName })
        .where(eq(repoRequests.id, id));
      await db
        .update(repoRequests)
        .set({ voteCount: target.voteCount + request.voteCount })
        .where(eq(repoRequests.id, targetRequestId));
    },
  );
}

/* -------------------------------- reports ------------------------------- */

export type ReportAdmin = {
  id: string;
  reporterUsername: string | null;
  targetType: string;
  targetId: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: Date;
};

export async function listReports(query: { cursor?: string; limit?: number | string; status?: string }): Promise<Page<ReportAdmin>> {
  const limit = normalizeLimit(query.limit);
  const conditions = [];
  if (query.status) conditions.push(eq(reports.status, query.status as never));
  const rows = await db
    .select({
      id: reports.id,
      reporterUsername: profiles.username,
      targetType: reports.targetType,
      targetId: reports.targetId,
      reason: reports.reason,
      details: reports.details,
      status: reports.status,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .leftJoin(profiles, eq(profiles.userId, reports.reporterUserId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(reports.createdAt), desc(reports.id))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return { items: page.map((row) => ({ ...row })), nextCursor: nextCursor(last, hasMore, last ? last.createdAt.toISOString() : null) };
}

export async function dismissReport(actor: AdminActor, meta: AdminMeta, id: string, note: string): Promise<void> {
  const rows = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
  if (!rows[0]) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "report.dismiss", "report", id), before: { status: rows[0].status }, after: { status: "dismissed", note } },
    async () => {
      await db
        .update(reports)
        .set({ status: "dismissed", handledBy: actor.user.id, handledAt: new Date() })
        .where(eq(reports.id, id));
    },
  );
}

export async function actionReport(
  actor: AdminActor,
  meta: AdminMeta,
  id: string,
  note: string,
  action?: "hide_repo" | "delete_list" | "suspend_profile",
): Promise<void> {
  const rows = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
  const report = rows[0];
  if (!report) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "report.action", "report", id), before: { status: report.status }, after: { status: "actioned", note, action } },
    async () => {
      if (action === "hide_repo" && report.targetType === "repo") {
        await db.update(repos).set({ status: "hidden" }).where(eq(repos.id, report.targetId));
      } else if (action === "delete_list" && report.targetType === "list") {
        await db.delete(lists).where(eq(lists.id, report.targetId));
      } else if (action === "suspend_profile" && report.targetType === "profile") {
        await db.update(profiles).set({ status: "suspended" }).where(eq(profiles.userId, report.targetId));
      }
      await db
        .update(reports)
        .set({ status: "actioned", handledBy: actor.user.id, handledAt: new Date() })
        .where(eq(reports.id, id));
    },
  );
}

/* -------------------------------- users -------------------------------- */

export type UserAdmin = {
  userId: string;
  username: string;
  displayName: string | null;
  email: string;
  avatarUrl: string | null;
  status: string;
  providers: string[];
  joinedAt: Date;
  favoritesCount: number;
  listsCount: number;
  reportsAgainst: number;
};

const PROFILE_SELECT = {
  userId: profiles.userId,
  username: profiles.username,
  displayName: profiles.displayName,
  email: authUser.email,
  avatarUrl: profiles.avatarUrl,
  status: profiles.status,
  joinedAt: profiles.createdAt,
  providers: sql<string[]>`coalesce((select array_agg(distinct ac.provider_id) from auth_account ac where ac.user_id = ${profiles.userId}), ARRAY[]::text[])`,
  favoritesCount: sql<number>`(select count(*) from favorites f where f.user_id = ${profiles.userId})`,
  listsCount: sql<number>`(select count(*) from lists l where l.user_id = ${profiles.userId})`,
  reportsAgainst: sql<number>`(select count(*) from reports r where r.target_type = ${"profile"} and r.target_id = ${profiles.userId})`,
};

export async function listUsers(query: { cursor?: string; limit?: number | string; q?: string; status?: string }): Promise<Page<UserAdmin>> {
  const limit = normalizeLimit(query.limit);
  const conditions = [];
  if (query.status) conditions.push(eq(profiles.status, query.status as never));
  const term = query.q?.trim();
  if (term) {
    const like = ilikePattern(term);
    conditions.push(
      or(
        sql`${profiles.username} ilike ${like}`,
        sql`${profiles.displayName} ilike ${like}`,
        sql`${authUser.email} ilike ${like}`,
      ),
    );
  }
  const rows = await db
    .select(PROFILE_SELECT)
    .from(profiles)
    .innerJoin(authUser, eq(authUser.id, profiles.userId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(profiles.createdAt), desc(profiles.userId))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return { items: page.map((row) => ({ ...row })), nextCursor: nextCursor(last ? { id: last.userId } : undefined, hasMore, last ? last.joinedAt.toISOString() : null) };
}

export async function getUserAdmin(userId: string): Promise<UserAdmin | null> {
  const rows = await db
    .select(PROFILE_SELECT)
    .from(profiles)
    .innerJoin(authUser, eq(authUser.id, profiles.userId))
    .where(eq(profiles.userId, userId))
    .limit(1);
  const row = rows[0];
  return row ? { ...row } : null;
}

export async function suspendUser(actor: AdminActor, meta: AdminMeta, userId: string): Promise<void> {
  await withAudit(
    { ...adminAudit(actor, meta, "user.suspend", "profile", userId), after: { status: "suspended" } },
    async () => {
      await db.update(profiles).set({ status: "suspended" }).where(eq(profiles.userId, userId));
    },
  );
}

export async function banUser(actor: AdminActor, meta: AdminMeta, userId: string): Promise<void> {
  await withAudit(
    { ...adminAudit(actor, meta, "user.ban", "profile", userId), after: { status: "banned" } },
    async () => {
      await db.update(profiles).set({ status: "banned" }).where(eq(profiles.userId, userId));
      await db.delete(authSession).where(eq(authSession.userId, userId));
    },
  );
}

export async function unbanUser(actor: AdminActor, meta: AdminMeta, userId: string): Promise<void> {
  await withAudit(
    { ...adminAudit(actor, meta, "user.unban", "profile", userId), after: { status: "active" } },
    async () => {
      await db.update(profiles).set({ status: "active" }).where(eq(profiles.userId, userId));
    },
  );
}

export async function deleteUser(actor: AdminActor, meta: AdminMeta, userId: string): Promise<void> {
  const owners = await db.select({ n: count() }).from(adminMembers).where(eq(adminMembers.role, "owner"));
  const targetIsOwner = await db
    .select({ n: count() })
    .from(adminMembers)
    .where(and(eq(adminMembers.userId, userId), eq(adminMembers.role, "owner")));
  if ((targetIsOwner[0]?.n ?? 0) > 0 && (owners[0]?.n ?? 0) <= 1) {
    throw unprocessable("At least one Owner must always exist.");
  }
  const rows = await db.select({ username: profiles.username }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
  if (!rows[0]) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "user.delete", "auth_user", userId), before: { username: rows[0].username } },
    async () => {
      await db.delete(authUser).where(eq(authUser.id, userId));
    },
  );
}