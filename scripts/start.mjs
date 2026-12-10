import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

/**
 * Production start command for Railway, Docker and local use.
 *
 * - Binds 0.0.0.0 by default. Railway sets HOSTNAME to the container name, and
 *   Next's standalone server honours HOSTNAME, which makes the app listen on an
 *   interface the platform proxy cannot reach (502). We therefore always force
 *   the bind host (override with BIND_HOST if a setup really needs it).
 * - Port defaults to 8080 (Railway's proxy port).
 * - Runs the standalone server when the build produced one, otherwise falls
 *   back to `next start`.
 */
const port = process.env.PORT || "8080";
const hostname = process.env.BIND_HOST || "0.0.0.0";
const env = { ...process.env, PORT: port, HOSTNAME: hostname };

const standalone = ".next/standalone/server.js";
const useStandalone = existsSync(standalone);
const [command, args] = useStandalone
  ? [process.execPath, [standalone]]
  : [
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-H", hostname, "-p", port],
    ];

console.log(
  "[start] RepoReel web on " + hostname + ":" + port + " (" + (useStandalone ? "standalone" : "next start") + ")",
);

const child = spawn(command, args, { stdio: "inherit", env });
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
