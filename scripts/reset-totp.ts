import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { closeDb, getSql } from "@/server/db";

/**
 * Break-glass script (spec section 12.1): clear a member's TOTP enrolment so
 * they can enrol again on the next /admin visit.
 *
 *   npx tsx scripts/reset-totp.ts someone@example.com
 */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npx tsx scripts/reset-totp.ts <email>");
    process.exit(1);
  }
  const db = getSql();
  const result = await db`
    update admin_members m
    set totp_secret_enc = null, totp_enrolled_at = null, recovery_codes_hash = '{}'
    from auth_user u
    where u.id = m.user_id and lower(u.email) = ${email}
    returning m.user_id
  `;
  if (result.length === 0) {
    console.error(`No admin_members row for ${email}.`);
  } else {
    console.log(`TOTP reset for ${email}. They will be asked to enrol again.`);
  }
  await closeDb();
}

main().catch(async (error) => {
  console.error("[reset-totp] failed", error);
  await closeDb();
  process.exit(1);
});
