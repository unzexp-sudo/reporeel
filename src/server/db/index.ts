import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

/**
 * One lazily-created connection pool per process (web and worker each have
 * their own). Nothing connects at import time, so `next build` never needs a
 * database.
 */
function createSql() {
  const connection = postgres(env().DATABASE_URL, {
    max: Number(process.env.PG_POOL_MAX ?? 10),
    idle_timeout: 30,
    connect_timeout: 15,
    onnotice: () => {},
  });
  return connection;
}

export type Sql = ReturnType<typeof createSql>;

function createDb(sql: Sql) {
  return drizzle(sql, { schema, logger: process.env.DRIZZLE_LOG === "true" });
}

export type Db = ReturnType<typeof createDb>;

let sqlInstance: Sql | undefined;
let dbInstance: Db | undefined;

export function getSql(): Sql {
  if (!sqlInstance) sqlInstance = createSql();
  return sqlInstance;
}

export function getDb(): Db {
  if (!dbInstance) dbInstance = createDb(getSql());
  return dbInstance;
}

/**
 * Lazy proxy so `import { db } from "@/server/db"` works everywhere without
 * opening a connection until the first query.
 */
export const db: Db = new Proxy({} as Db, {
  get(_target, property, receiver) {
    const real = getDb();
    const value = Reflect.get(real as object, property, receiver);
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(real) : value;
  },
});

export async function closeDb(): Promise<void> {
  if (sqlInstance) {
    await sqlInstance.end({ timeout: 5 });
    sqlInstance = undefined;
    dbInstance = undefined;
  }
}

export { schema };
