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

/**
 * Voiceover for one script.
 *
 * Model fallbacks mirror the proven call in scripts/generate-ugc-vo.mjs: the
 * newest model is tried first, then the long-standing multilingual one. Voice
 * settings match the channel style contract (main-channel.v1) so every video
 * sounds like the same presenter.
 */
export async function synthesizeVoice(text: string): Promise<Buffer> {
  const voiceId = env().ELEVENLABS_VOICE_ID_MAIN;
  if (!voiceId) {
    throw new Error("ELEVENLABS_VOICE_ID_MAIN is not set. Copy the voice id from the ElevenLabs dashboard.");
  }

  const models = [env().ELEVENLABS_MODEL, "eleven_multilingual_v2"].filter(
    (model, index, all) => model && all.indexOf(model) === index,
  );

  let lastError: unknown = null;
  for (const modelId of models) {
    try {
      const stream = await getElevenLabs().textToSpeech.convert(voiceId, {
        text: text.trim().slice(0, 4000),
        modelId,
        outputFormat: "mp3_44100_128",
        voiceSettings: {
          stability: 0.45,
          similarityBoost: 0.8,
          style: 0.35,
          useSpeakerBoost: true,
          speed: 1,
        },
      });

      const reader = (stream as ReadableStream<Uint8Array>).getReader();
      const chunks: Buffer[] = [];
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(Buffer.from(value));
      }
      const audio = Buffer.concat(chunks);
      if (audio.byteLength === 0) throw new Error("ElevenLabs returned empty audio.");
      return audio;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("ElevenLabs synthesis failed.");
}
