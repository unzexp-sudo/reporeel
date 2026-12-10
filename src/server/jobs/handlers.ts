import type { PgBoss } from "pg-boss";
import { JOB_NAMES } from "@/server/jobs/queue";

/**
 * Job handler registry (spec section 13). Each handler is idempotent, has a
 * timeout and alerts after its final failed retry.
 *
 * NOTE: the concrete handlers are implemented in the M5 milestone modules
 * (github ingestion, media pipeline, maintenance). This registry wires them up
 * and must stay exhaustive over JOB_NAMES.
 */
export type JobHandlerContext = {
  boss: PgBoss;
  name: string;
  log: (message: string, data?: Record<string, unknown>) => void;
};

export type JobHandler = (
  jobs: { id: string; data: unknown; retryCount: number }[],
  context: JobHandlerContext,
) => Promise<void>;

export const jobHandlers: Partial<Record<(typeof JOB_NAMES)[number], JobHandler>> = {};

export async function registerAllHandlers(boss: PgBoss): Promise<void> {
  for (const name of JOB_NAMES) {
    const handler = jobHandlers[name];
    await boss.work(name, async (jobs) => {
      const context: JobHandlerContext = {
        boss,
        name,
        log: (message, data) =>
          console.log(JSON.stringify({ job: name, message, ...data })),
      };
      if (!handler) {
        context.log("no handler registered (placeholder)");
        return;
      }
      await handler(
        jobs.map((job) => ({ id: job.id, data: job.data, retryCount: job.retryCount })),
        context,
      );
    });
  }
}
