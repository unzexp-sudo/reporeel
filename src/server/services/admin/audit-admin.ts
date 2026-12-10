import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { auditLog } from "@/server/db/schema";
import { normalizeLimit } from "@/lib/cursor";
import { nextCursor, resolveCursor, type Page } from "@/server/services/admin/shared";

/** Audit log read + CSV export (spec section 12.3). */

export type AuditRow = typeof auditLog.$inferSelect;

export async function listAudit(query: {
  cursor?: string;
  limit?: number | string;
  actor?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  from?: string;
  to?: string;
}): Promise<Page<AuditRow>> {
  const limit = normalizeLimit(query.limit);
  const conditions = [];
  if (query.action) conditions.push(ilike(auditLog.action, "%" + query.action + "%"));
  if (query.targetType) conditions.push(eq(auditLog.targetType, query.targetType));
  if (query.targetId) conditions.push(eq(auditLog.targetId, query.targetId));
  if (query.from) {
    const parsed = new Date(query.from);
    if (!Number.isNaN(parsed.getTime())) conditions.push(sql`${auditLog.ts} >= ${parsed}`);
  }
  if (query.to) {
    const parsed = new Date(query.to);
    if (!Number.isNaN(parsed.getTime())) conditions.push(sql`${auditLog.ts} <= ${parsed}`);
  }

  const cursor = resolveCursor(query.cursor);
  if (cursor) {
    const value = new Date(String(cursor.sortValue ?? Date.now()));
    conditions.push(or(sql`${auditLog.ts} < ${value}`, and(sql`${auditLog.ts} = ${value}`, sql`${auditLog.id} < ${cursor.id}`)));
  }

  const rows = await db
    .select()
    .from(auditLog)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(auditLog.ts), desc(auditLog.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return { items: page, nextCursor: nextCursor(last, hasMore, last ? last.ts.toISOString() : null) };
}

export async function exportAuditCsv(query: { actor?: string; action?: string; targetType?: string; targetId?: string; from?: string; to?: string }): Promise<string> {
  const conditions = [];
  if (query.action) conditions.push(ilike(auditLog.action, "%" + query.action + "%"));
  if (query.targetType) conditions.push(eq(auditLog.targetType, query.targetType));
  if (query.targetId) conditions.push(eq(auditLog.targetId, query.targetId));
  if (query.from) {
    const parsed = new Date(query.from);
    if (!Number.isNaN(parsed.getTime())) conditions.push(sql`${auditLog.ts} >= ${parsed}`);
  }
  if (query.to) {
    const parsed = new Date(query.to);
    if (!Number.isNaN(parsed.getTime())) conditions.push(sql`${auditLog.ts} <= ${parsed}`);
  }
  const rows = await db
    .select()
    .from(auditLog)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(auditLog.ts), desc(auditLog.id))
    .limit(5000);

  const header = ["ts", "actor_user_id", "actor_role", "action", "target_type", "target_id", "before", "after", "ip", "user_agent"];
  const escape = (value: unknown) => {
    const raw = value == null ? "" : String(value);
    return String.fromCharCode(34) + raw.replace(/"/g, String.fromCharCode(34) + String.fromCharCode(34)) + String.fromCharCode(34);
  };
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push([row.ts.toISOString(), row.actorUserId ?? "", row.actorRole ?? "", row.action, row.targetType ?? "", row.targetId ?? "", row.before ? JSON.stringify(row.before) : "", row.after ? JSON.stringify(row.after) : "", row.ip ?? "", row.userAgent ?? ""].map(escape).join(","));
  }
  return lines.join("\n");
}