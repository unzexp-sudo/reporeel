import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { getBoss, ensureQueuesAndSchedules, stopBoss } from "@/server/jobs/queue";
import { registerAllHandlers } from "@/server/jobs/handlers";

/**
 * Worker entry point (spec sections 3.1 and 13). Two processes share the repo:
 * the Next.js web app and this pg-boss worker.
 */
async function main() {
  console.log("[worker] starting");
  const boss = await getBoss();
  await ensureQueuesAndSchedules(boss);
  await registerAllHandlers(boss);
  console.log("[worker] registered queues, schedules and handlers");

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[worker] ${signal} received, draining`);
    try {
      await stopBoss();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error) => {
  console.error("[worker] fatal", error);
  process.exit(1);
});
