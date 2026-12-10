import { cp, mkdir, access } from "node:fs/promises";
import { join } from "node:path";

/**
 * `next build` with `output: "standalone"` does not copy static assets into
 * the standalone directory. This runs automatically as the npm `postbuild`
 * hook so `npm start` (and both Dockerfiles) serve a complete app.
 */
const root = process.cwd();
const standalone = join(root, ".next", "standalone");

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!(await exists(standalone))) {
    console.warn("[postbuild] no .next/standalone directory; skipping copy");
    return;
  }
  await mkdir(join(standalone, ".next"), { recursive: true });
  await cp(join(root, ".next", "static"), join(standalone, ".next", "static"), { recursive: true });
  if (await exists(join(root, "public"))) {
    await cp(join(root, "public"), join(standalone, "public"), { recursive: true });
  }
  console.log("[postbuild] copied .next/static and public into .next/standalone");
}

main().catch((error) => {
  console.error("[postbuild] failed", error);
  process.exit(1);
});
