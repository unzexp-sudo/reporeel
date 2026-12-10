import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { adminMembers } from "@/server/db/schema";
import { ApiError } from "@/server/api/errors";
import { kvDel, kvGet, kvSet } from "@/server/redis";
import {
  clearFailedAttempts,
  createTotpEnrollment,
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  markMfaVerified,
  markStepUpVerified,
  matchesRecoveryCode,
  recordFailedAttempt,
  renderQrCode,
  verifyTotpCode,
} from "@/server/auth/admin-mfa";

/** Admin TOTP enrollment / verification / step-up (spec section 12.1). */

const PENDING_PREFIX = "admin:mfa:pending:";

export async function beginEnrollment(sessionId: string, email: string) {
  const { secret, otpauthUrl } = createTotpEnrollment(email);
  const qrDataUrl = await renderQrCode(otpauthUrl);
  await kvSet(PENDING_PREFIX + sessionId, encryptTotpSecret(secret), 600);
  return { secret, otpauthUrl, qrDataUrl };
}

export async function confirmEnrollment(userId: string, sessionId: string, code: string) {
  const pending = await kvGet(PENDING_PREFIX + sessionId);
  if (!pending) throw new ApiError(400, "enrollment_expired", "Enrollment expired. Start again.");
  const secret = decryptTotpSecret(pending);
  if (!(await verifyTotpCode(secret, code))) throw new ApiError(400, "invalid_code", "That code is not valid.");
  const recoveryCodes = generateRecoveryCodes(10);
  const hashes = recoveryCodes.map(hashRecoveryCode);
  await db
    .update(adminMembers)
    .set({ totpSecretEnc: encryptTotpSecret(secret), totpEnrolledAt: new Date(), recoveryCodesHash: hashes })
    .where(eq(adminMembers.userId, userId));
  await kvDel(PENDING_PREFIX + sessionId);
  await markMfaVerified(sessionId);
  await clearFailedAttempts(userId);
  return { recoveryCodes };
}

export async function verifySession(userId: string, sessionId: string, code: string, recovery: boolean): Promise<void> {
  if (recovery) {
    const rows = await db.select({ hashes: adminMembers.recoveryCodesHash }).from(adminMembers).where(eq(adminMembers.userId, userId)).limit(1);
    const hashes = rows[0]?.hashes ?? [];
    const index = matchesRecoveryCode(code, hashes);
    if (index < 0) {
      await recordFailedAttempt(userId);
      throw new ApiError(400, "invalid_code", "That recovery code is not valid.");
    }
    const remaining = hashes.filter((_, i) => i !== index);
    await db.update(adminMembers).set({ recoveryCodesHash: remaining }).where(eq(adminMembers.userId, userId));
    await markMfaVerified(sessionId);
    await clearFailedAttempts(userId);
    return;
  }
  const rows = await db.select({ secret: adminMembers.totpSecretEnc }).from(adminMembers).where(eq(adminMembers.userId, userId)).limit(1);
  const secret = rows[0]?.secret;
  if (!secret) throw new ApiError(400, "not_enrolled", "Two-factor authentication is not set up.");
  if (!(await verifyTotpCode(decryptTotpSecret(secret), code))) {
    const attempts = await recordFailedAttempt(userId);
    throw new ApiError(400, "invalid_code", attempts >= 5 ? "Too many attempts. Try again in 15 minutes." : "That code is not valid.");
  }
  await markMfaVerified(sessionId);
  await clearFailedAttempts(userId);
}

export async function stepUp(userId: string, sessionId: string, code: string): Promise<void> {
  const rows = await db.select({ secret: adminMembers.totpSecretEnc }).from(adminMembers).where(eq(adminMembers.userId, userId)).limit(1);
  const secret = rows[0]?.secret;
  if (!secret) throw new ApiError(400, "not_enrolled", "Two-factor authentication is not set up.");
  if (!(await verifyTotpCode(decryptTotpSecret(secret), code))) {
    await recordFailedAttempt(userId);
    throw new ApiError(400, "invalid_code", "That code is not valid.");
  }
  await markStepUpVerified(sessionId);
  await clearFailedAttempts(userId);
}