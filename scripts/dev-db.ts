import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import EmbeddedPostgres from "embedded-postgres";

/**
 * Local Postgres without Docker: `npm run db:local` starts an embedded cluster
 * on 127.0.0.1:5433 with data in ./.pgdata. Equivalent to the docker-compose
 * service for machines without a container runtime.
 */
async function main() {
  const port = Number(process.env.LOCAL_PG_PORT ?? 5433);
  const pg = new EmbeddedPostgres({
    databaseDir: ".pgdata",
    port,
    user: "postgres",
    password: "postgres",
    persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: (message) => console.log(`[pg] ${message}`),
    onError: (message) => console.error(`[pg] ${String(message)}`),
  });

  try {
    await pg.initialise();
    console.log("[pg] initialised cluster in ./.pgdata");
  } catch (error) {
    console.log("[pg] cluster already initialised");
  }

  await pg.start();
  console.log(`[pg] listening on 127.0.0.1:${port}`);

  try {
    await pg.createDatabase("reporeel");
    console.log("[pg] created database reporeel");
  } catch {
    console.log("[pg] database reporeel already exists");
  }

  console.log(
    "DATABASE_URL=postgres://postgres:postgres@127.0.0.1:" + port + "/reporeel",
  );
  console.log("Next: npm run db:migrate && npm run db:seed");

  const shutdown = async () => {
    console.log("[pg] stopping");
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
  await new Promise(() => {});
}

main().catch((error) => {
  console.error("[pg] failed", error);
  process.exit(1);
});
