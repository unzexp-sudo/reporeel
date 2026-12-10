import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

/**
 * Pre-deploy migration for Railway/Docker. Uses only production dependencies
 * (`drizzle-kit` is a devDependency and is not present in the runtime image).
 * The generated SQL in ./drizzle is committed, so no schema generation happens
 * here. Idempotent: drizzle records applied migrations in its journal table.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("[migrate] DATABASE_URL is not set");
    process.exit(1);
  }
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
    console.log("[migrate] database is up to date");
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("[migrate] failed", error);
  process.exit(1);
});
