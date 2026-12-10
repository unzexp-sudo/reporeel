import { and, eq, gt, lt, or, type SQL } from "drizzle-orm";
import { decodeCursor, encodeCursor } from "@/lib/cursor";
import { auditActor, type AuditInput } from "@/server/services/audit";
import type { AdminRole } from "@/lib/constants";

/** Keyset page shape returned by every admin table endpoint. */
export type Page<T> = { items: T[]; nextCursor: string | null };

export type SortDir = "asc" | "desc";

export function parseSortDir(value: string | null | undefined): SortDir {
  return value === "asc" ? "asc" : "desc";
}

/** Resolve and validate the opaque cursor from the query string. */
export function resolveCursor(raw: string | null | undefined): { sortValue: string | number | null; id: string } | null {
  return decodeCursor(raw);
}

/**
 * Build the (sort column, id) keyset comparison once the sort value has been
 * coerced to the column's type. Returns null for the first page.
 */
export function keysetWhere(
  column: SQL<unknown>,
  direction: SortDir,
  cursor: { sortValue: string | number | null; id: string } | null,
  idColumn: SQL<unknown>,
  value: string | number | Date | null,
): SQL<unknown> | undefined {
  if (!cursor || value === null || value === undefined) return undefined;
  return direction === "desc"
    ? or(lt(column, value), and(eq(column, value), lt(idColumn, cursor.id)))
    : or(gt(column, value), and(eq(column, value), gt(idColumn, cursor.id)));
}

export function nextCursor(
  row: { id: string | number } | undefined,
  hasMore: boolean,
  sortValue: string | number | null,
): string | null {
  if (!hasMore || !row) return null;
  return encodeCursor({ sortValue, id: String(row.id) });
}

/** Audit metadata captured from the incoming request. */
export type AdminMeta = { ip: string | null; userAgent: string | null };

export type AdminActor = { user: { id: string }; role: AdminRole | string };

/** Build an AuditInput with the actor and request metadata pre-filled. */
export function adminAudit(
  actor: AdminActor,
  meta: AdminMeta,
  action: string,
  targetType?: string | null,
  targetId?: string | null,
): Omit<AuditInput, "before" | "after"> {
  return {
    actor: auditActor(actor),
    action,
    targetType: targetType ?? null,
    targetId: targetId ?? null,
    ip: meta.ip,
    userAgent: meta.userAgent,
  };
}

/** SQL literal helpers reused across admin lists. */
export function ilikePattern(term: string): string {
  return `%${term.replace(/[%_]/g, "")}%`;
}
