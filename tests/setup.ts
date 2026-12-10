import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });
loadEnv();

Object.assign(process.env, { NODE_ENV: process.env.NODE_ENV ?? "test" });
// Tests run against the local embedded Postgres started by `npm run db:local`.
process.env.DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5433/reporeel";
process.env.E2E_AUTH_BYPASS = "true";
