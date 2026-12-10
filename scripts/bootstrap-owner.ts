import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { eq, sql } from "drizzle-orm";
import { getSql, closeDb } from "@/server/db";
import { adminMembers, authUser } from "@/server/db/schema";

/**
 * Break-glass script (spec section 12.1): promote a verified email to Owner,
 * or create the owner membership for an existing user.
 *
 *   npx tsx scripts/bootstrap-owner.ts someone@example.com
 */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npx tsx scripts/bootstrap-owner.ts <email>");
    process.exit(1);
  }
  const db = getSql();
  const users = await db<{ id: string; email: string }[]>`
    select id, email from auth_user where lower(email) = ${email} limit 1
  `;
  const user = users[0];
  if (!user) {
    // Register the email as a bootstrap owner so the first sign-in promotes it.
    const current = process.env.ADMIN_BOOTSTRAP_OWNERS ?? "";
    const owners = new Set(
      current
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean),
    );
    owners.add(email);
    console.log(
      `User not found. Add this line to .env.local, then sign in once:\nADMIN_BOOTSTRAP_OWNERS=${[...owners].join(",")}`,
    );
    await closeDb();
    return;
  }

  await db`
    insert into admin_members (user_id, role, created_by)
    values (${user.id}, 'owner', ${user.id})
    on conflict (user_id) do update set role = 'owner'
  `;
  console.log(`${email} is now an Owner. Sign in and enrol TOTP at /admin/security.`);
  await closeDb();
}

main().catch(async (error) => {
  console.error("[bootstrap-owner] failed", error);
  await closeDb();
  process.exit(1);
});
