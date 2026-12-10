import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

/**
 * Production start command for Railway, Docker and local use.
 *
 * - Binds 0.0.0.0:PORT, defaulting to 8080 because that is Railway's proxy port.
 * - Runs the standalone server when `next build` produced one (the configured
 *   output mode), because Next explicitly does not support `next start` there.
 * - Falls back to `next start` when the build is not standalone, so the script
 *   keeps working if the output mode changes.
 */
const port = process.env.PORT || "8080";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const env = { ...process.env, PORT: port, HOSTNAME: hostname };

const standalone = ".next/standalone/server.js";
const useStandalone = existsSync(standalone);
const [command, args] = useStandalone
  ? [process.execPath, [standalone]]
  : [process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", hostname, "-p", port]];

console.log(
  `[start] RepoReel web on ${hostname}:${port} (${useStandalone ? "standalone" : "next start"})`,
);

const child = spawn(command, args, { stdio: "inherit", env });
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
