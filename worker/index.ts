import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { getBoss, ensureQueuesAndSchedules, stopBoss } from "@/server/jobs/queue";
import { registerAllHandlers } from "@/server/jobs/handlers";

/**
 * Configuration preflight.
 *
 * Keys are routinely pasted into the web service only; jobs then run here and
 * fail one by one with an opaque provider error. Failing at boot makes the
 * misconfiguration obvious at deploy time instead of at the first script.
 */
function preflight(): void {
  const required = ["DATABASE_URL", "DEEPSEEK_API_KEY"];
  const optional = ["ELEVENLABS_API_KEY", "HAPPYWAN_API_KEY", "GITHUB_API_TOKEN"];
  const missing = required.filter((name) => !process.env[name]?.trim());
  const absent = optional.filter((name) => !process.env[name]?.trim());

  console.log(
    JSON.stringify({
      message: "worker config",
      models: {
        writer: process.env.DEEPSEEK_MODEL_WRITER ?? "deepseek-v4-pro",
        fast: process.env.DEEPSEEK_MODEL_FAST ?? "deepseek-flash",
      },
      missingRequired: missing,
      optionalAbsent: absent,
    }),
  );

  if (missing.length > 0) {
    console.error(
      `[worker] refusing to start: missing ${missing.join(", ")}. Set these on the worker service, not only on web.`,
    );
    process.exit(1);
  }
}

/**
 * Worker entry point (spec sections 3.1 and 13). Two processes share the repo:
 * the Next.js web app and this pg-boss worker.
 */
async function main() {
  console.log("[worker] starting");
  preflight();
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
