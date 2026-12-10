import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { generateSecret, generateURI, verify as verifyToken } from "otplib";
import QRCode from "qrcode";
import { env } from "@/lib/env";
import { brand } from "@/config/brand";
import { kvDel, kvGet, kvSet } from "@/server/redis";

/**
 * Admin TOTP (spec section 12.1). Implemented directly with otplib rather than
 * the auth library's two-factor plugin, which targets password sign-ins.
 */

const MFA_KEY_PREFIX = "admin:mfa:";
const MFA_ATTEMPTS_PREFIX = "admin:mfa:attempts:";
const MFA_LOCK_PREFIX = "admin:mfa:lock:";

export const MFA_MAX_ATTEMPTS = 5;
export const MFA_LOCK_SECONDS = 15 * 60;
export const STEP_UP_SECONDS = 10 * 60;

function encryptionKey(): Buffer {
  const configured = env().ADMIN_TOTP_ENCRYPTION_KEY;
  if (!configured) {
    throw new Error("ADMIN_TOTP_ENCRYPTION_KEY is required to enrol admin MFA.");
  }
  const key = Buffer.from(configured, "base64");
  if (key.length !== 32) {
    throw new Error("ADMIN_TOTP_ENCRYPTION_KEY must be a 32-byte base64 key.");
  }
  return key;
}

/** AES-256-GCM: iv(12) + tag(16) + ciphertext, base64. */
export function encryptTotpSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString("base64");
}

export function decryptTotpSecret(payload: string): string {
  const raw = Buffer.from(payload, "base64");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const ciphertext = raw.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function createTotpEnrollment(email: string): {
  secret: string;
  otpauthUrl: string;
} {
  const secret = generateSecret();
  const otpauthUrl = generateURI({ issuer: brand.name, label: email, secret });
  return { secret, otpauthUrl };
}

export async function renderQrCode(otpauthUrl: string): Promise<string> {
  return QRCode.toDataURL(otpauthUrl, { margin: 1, width: 240, errorCorrectionLevel: "M" });
}

/** Normalise the different otplib verify return shapes. */
export async function verifyTotpCode(secret: string, token: string): Promise<boolean> {
  const cleaned = token.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned)) return false;
  try {
    const result = (await verifyToken({
      secret,
      token: cleaned,
      epochTolerance: 30,
    })) as unknown;
    if (typeof result === "boolean") return result;
    if (result && typeof result === "object" && "valid" in result) {
      return Boolean((result as { valid: unknown }).valid);
    }
    return false;
  } catch {
    return false;
  }
}

export function generateRecoveryCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const raw = randomBytes(5).toString("hex").toUpperCase();
    return `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
  });
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}

export function matchesRecoveryCode(code: string, hashes: string[]): number {
  const target = Buffer.from(hashRecoveryCode(code), "utf8");
  for (let index = 0; index < hashes.length; index += 1) {
    const candidate = Buffer.from(hashes[index]!, "utf8");
    if (candidate.length === target.length && timingSafeEqual(candidate, target)) {
      return index;
    }
  }
  return -1;
}

/* ------------------------------- sessions ------------------------------- */

/** Flag an admin session as MFA-verified for ADMIN_SESSION_HOURS. */
export async function markMfaVerified(sessionId: string): Promise<void> {
  const ttl = env().ADMIN_SESSION_HOURS * 3600;
  await kvSet(`${MFA_KEY_PREFIX}${sessionId}`, "1", ttl);
}

export async function isMfaVerified(sessionId: string): Promise<boolean> {
  return (await kvGet(`${MFA_KEY_PREFIX}${sessionId}`)) === "1";
}

export async function clearMfaVerified(sessionId: string): Promise<void> {
  await kvDel(`${MFA_KEY_PREFIX}${sessionId}`);
}

/** Fresh TOTP within the last 10 minutes, required for step-up actions. */
export async function markStepUpVerified(sessionId: string): Promise<void> {
  await kvSet(`admin:stepup:${sessionId}`, "1", STEP_UP_SECONDS);
}

export async function hasStepUp(sessionId: string): Promise<boolean> {
  return (await kvGet(`admin:stepup:${sessionId}`)) === "1";
}

/* ------------------------------ lockout ------------------------------- */

export async function recordFailedAttempt(userId: string): Promise<number> {
  const key = `${MFA_ATTEMPTS_PREFIX}${userId}`;
  const current = Number((await kvGet(key)) ?? "0") + 1;
  await kvSet(key, String(current), MFA_LOCK_SECONDS);
  if (current >= MFA_MAX_ATTEMPTS) {
    await kvSet(`${MFA_LOCK_PREFIX}${userId}`, "1", MFA_LOCK_SECONDS);
    await kvDel(key);
  }
  return current;
}

export async function isLockedOut(userId: string): Promise<boolean> {
  return (await kvGet(`${MFA_LOCK_PREFIX}${userId}`)) === "1";
}

export async function clearFailedAttempts(userId: string): Promise<void> {
  await kvDel(`${MFA_ATTEMPTS_PREFIX}${userId}`);
  await kvDel(`${MFA_LOCK_PREFIX}${userId}`);
}
