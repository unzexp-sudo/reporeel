import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { env } from "@/lib/env";

/**
 * ElevenLabs server client (text-to-speech, voice generation).
 *
 * Server-only: the SDK reads ELEVENLABS_API_KEY from the process environment.
 * `next dev`/`next start` load it from .env; the worker loads it explicitly in
 * worker/index.ts. Never import this from a client component, and never expose
 * the key with a NEXT_PUBLIC_ prefix.
 */

let client: ElevenLabsClient | null = null;

export function hasElevenLabsKey(): boolean {
  return Boolean(env().ELEVENLABS_API_KEY);
}

export function getElevenLabs(): ElevenLabsClient {
  const apiKey = env().ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ELEVENLABS_API_KEY is not set. Add it to .env for server-side use (see .env.example).",
    );
  }
  if (!client) {
    client = new ElevenLabsClient({ apiKey });
  }
  return client;
}
