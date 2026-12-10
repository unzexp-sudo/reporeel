import { env } from "@/lib/env";

/**
 * One generic webhook for Slack- or Discord-compatible alerts (spec section 2).
 * Never logs secrets; failures are swallowed so a downed webhook can't take a
 * job with it.
 */
export async function sendAlert(title: string, fields?: Record<string, unknown>): Promise<void> {
  const url = env().ALERT_WEBHOOK_URL;
  if (!url) return;
  const lines = [title];
  if (fields) {
    for (const [key, value] of Object.entries(fields)) {
      lines.push(key + ": " + String(value));
    }
  }
  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: lines.join("\n") }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.error("[alerts] webhook delivery failed", error);
  }
}

/** Alert used by the queue when a job exhausts its retries. */
export async function alertJobFailure(name: string, error: unknown): Promise<void> {
  await sendAlert("Job failed: " + name, {
    error: error instanceof Error ? error.message.slice(0, 500) : String(error),
  });
}
