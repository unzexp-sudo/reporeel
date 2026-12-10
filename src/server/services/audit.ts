import { db } from "@/server/db";
import { auditLog } from "@/server/db/schema";
import type { AdminRole } from "@/lib/constants";

/**
 * Every admin mutation goes through withAudit() (spec section 12.1). The table
 * has an append-only trigger, so a row here can never be changed or deleted.
 */
export type AuditActor = {
  userId: string | null;
  role: AdminRole | string | null;
};

export type AuditInput = {
  actor: AuditActor;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
};

function normaliseIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const value = ip.trim();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value) || value.includes(":")) return value;
  return null;
}

export async function writeAudit(input: AuditInput): Promise<void> {
  await db.insert(auditLog).values({
    actorUserId: input.actor.userId,
    actorRole: String(input.actor.role ?? ""),
    action: input.action,
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    before: (input.before ?? null) as never,
    after: (input.after ?? null) as never,
    ip: normaliseIp(input.ip),
    userAgent: input.userAgent ?? null,
  });
}

/**
 * Run a mutation and record the audit entry. The mutation result is returned
 * unchanged so callers can respond with it.
 */
export async function withAudit<T>(
  input: AuditInput,
  mutation: () => Promise<T>,
): Promise<T> {
  const result = await mutation();
  await writeAudit(input);
  return result;
}

/** Page/route helper: builds the actor from the admin context. */
export function auditActor(context: { user: { id: string }; role: AdminRole | string }): AuditActor {
  return { userId: context.user.id, role: context.role };
}
