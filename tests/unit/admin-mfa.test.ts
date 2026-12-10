import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  encryptTotpSecret,
  decryptTotpSecret,
  createTotpEnrollment,
  verifyTotpCode,
  generateRecoveryCodes,
  hashRecoveryCode,
  matchesRecoveryCode,
} from "@/server/auth/admin-mfa";
import { resetEnvCache } from "@/lib/env";
import { generateSync } from "otplib";

// The configured dev key in .env.example decodes to 34 bytes; the AES-256-GCM
// path requires exactly 32 bytes, so the tests set a correct key explicitly.
const VALID_KEY = Buffer.from("0123456789abcdef0123456789abcdef", "utf8").toString("base64");

beforeAll(() => {
  process.env.ADMIN_TOTP_ENCRYPTION_KEY = VALID_KEY;
  resetEnvCache();
});

afterAll(() => {
  resetEnvCache();
});

describe("TOTP secret encryption", () => {
  it("round-trips a secret through AES-256-GCM", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const encrypted = encryptTotpSecret(secret);
    expect(encrypted).not.toBe(secret);
    expect(decryptTotpSecret(encrypted)).toBe(secret);
  });

  it("produces different ciphertext each call (random IV)", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    expect(encryptTotpSecret(secret)).not.toBe(encryptTotpSecret(secret));
  });
});

describe("TOTP enrollment and verification", () => {
  it("generates an otpauth URL with the issuer and label", () => {
    const { secret, otpauthUrl } = createTotpEnrollment("admin@example.com");
    expect(otpauthUrl).toContain("otpauth://totp/");
    expect(otpauthUrl).toContain("RepoReel");
    expect(otpauthUrl).toContain("issuer=RepoReel");
    expect(secret).toMatch(/^[A-Z2-7]{16,}$/);
  });

  it("verifies a freshly generated code and rejects garbage", async () => {
    const { secret } = createTotpEnrollment("admin@example.com");
    const token = generateSync({ secret });
    expect(await verifyTotpCode(secret, token)).toBe(true);
    expect(await verifyTotpCode(secret, "000000")).toBe(false);
    expect(await verifyTotpCode(secret, "12345")).toBe(false);
    expect(await verifyTotpCode(secret, "abcdef")).toBe(false);
    // whitespace in the token is tolerated (the generated code still matches)
    expect(await verifyTotpCode(secret, token.slice(0, 3) + " " + token.slice(3))).toBe(true);
  });
});

describe("recovery codes", () => {
  it("generates ten formatted codes", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/);
    }
  });

  it("hashes and matches recovery codes case-insensitively", () => {
    const code = "ABCDE-FGHIJ";
    const hashes = [hashRecoveryCode(code)];
    expect(matchesRecoveryCode(" abcde-fghij ", hashes)).toBe(0);
    expect(matchesRecoveryCode("ZZZZZ-ZZZZZ", hashes)).toBe(-1);
  });
});
