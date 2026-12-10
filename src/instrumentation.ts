import { collectConfigProblems } from "@/lib/boot-checks";

/**
 * Boot diagnostics (Next.js instrumentation hook). Prints a short, secret-free
 * report into the container logs on startup and probes Postgres once. It never
 * throws: a broken variable should be visible, not crash the deploy.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const problems = collectConfigProblems();
  if (problems.length > 0) {
    console.warn(
      "[boot] " + problems.length + " production configuration problem(s):\n" +
        problems.map((problem, index) => "  " + (index + 1) + ". " + problem.key + " " + problem.message).join("\n"),
    );
  } else {
    console.log("[boot] production configuration looks complete");
  }

  try {
    const { getSql } = await import("@/server/db");
    const sql = getSql();
    await Promise.race([
      sql`select 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout after 5s")), 5000)),
    ]);
    console.log("[boot] postgres reachable");
  } catch (error) {
    console.error(
      "[boot] postgres NOT reachable: " + (error as Error).message +
        ". Check DATABASE_URL (private-network host) and that the Postgres service is running.",
    );
  }
}
