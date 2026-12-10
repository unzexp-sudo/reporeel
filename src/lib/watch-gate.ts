/**
 * Client side of the one-free-reel gate. The server owns the decision (an
 * httpOnly cookie marks the single video a guest unlocked); this helper only
 * asks it and reports the answer.
 */
export type PlaybackGrant = { allowed: boolean; reason?: "limit" | "invalid" | "network" };

export async function requestPlayback(videoId: string): Promise<PlaybackGrant> {
  try {
    const response = await fetch("/api/watch/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoId }),
      cache: "no-store",
    });
    if (response.ok) return { allowed: true };
    const payload = (await response.json().catch(() => null)) as { reason?: string } | null;
    if (response.status === 403 && payload?.reason === "limit") {
      return { allowed: false, reason: "limit" };
    }
    // Any other failure must not look like a paywall; let the player try.
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}
