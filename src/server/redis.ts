import Redis from "ioredis";
import { env } from "@/lib/env";

/**
 * Redis is used for rate limiting, admin MFA session flags and short-lived
 * caches (spec section 3.1). In development, when REDIS_URL is unset or the
 * server is unreachable, an in-process fallback keeps the app usable.
 * Production always requires Redis (verified by /api/ready).
 */

type MemoryEntry = { value: string; expiresAt: number | null };

class MemoryStore {
  private readonly map = new Map<string, MemoryEntry>();
  private readonly lists = new Map<string, number[]>();

  get(key: string): string | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt < Date.now()) {
      this.map.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: string, ttlSeconds?: number): void {
    this.map.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  del(key: string): void {
    this.map.delete(key);
    this.lists.delete(key);
  }

  sliding(key: string, windowMs: number, limit: number): { allowed: boolean; remaining: number; retryAfter: number } {
    const now = Date.now();
    const entries = (this.lists.get(key) ?? []).filter((ts) => ts > now - windowMs);
    if (entries.length >= limit) {
      const oldest = entries[0] ?? now;
      this.lists.set(key, entries);
      return { allowed: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
    }
    entries.push(now);
    this.lists.set(key, entries);
    return { allowed: true, remaining: limit - entries.length, retryAfter: 0 };
  }

  clear(): void {
    this.map.clear();
    this.lists.clear();
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __rrMemoryStore: MemoryStore | undefined;
}

/**
 * Kept on globalThis so a dev-server hot reload does not silently drop rate
 * limit counters or admin MFA flags. Production uses Redis anyway.
 */
const memory: MemoryStore = (globalThis.__rrMemoryStore ??= new MemoryStore());
let client: Redis | null = null;
let connecting: Promise<Redis | null> | null = null;
let warned = false;

function warnOnce(message: string) {
  if (warned) return;
  warned = true;
  console.warn(`[redis] ${message}`);
}

export function redisEnabled(): boolean {
  return Boolean(env().REDIS_URL);
}

export async function getRedis(): Promise<Redis | null> {
  if (!redisEnabled()) return null;
  if (client) return client;
  if (!connecting) {
    const url = env().REDIS_URL!;
    connecting = (async () => {
      const instance = new Redis(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 2,
        enableOfflineQueue: false,
        connectTimeout: 2000,
      });
      instance.on("error", (error) => {
        if (process.env.NODE_ENV !== "test") {
          warnOnce(`connection problem (${error.message}); using in-process fallback`);
        }
      });
      try {
        await instance.connect();
        client = instance;
        return instance;
      } catch (error) {
        warnOnce(
          `unreachable (${(error as Error).message}); using in-process fallback. Set REDIS_URL to enable Redis.`,
        );
        instance.disconnect();
        connecting = null;
        return null;
      }
    })();
  }
  return connecting;
}

export async function kvGet(key: string): Promise<string | null> {
  const redis = await getRedis();
  if (!redis) return memory.get(key);
  try {
    return await redis.get(key);
  } catch {
    return memory.get(key);
  }
}

export async function kvSet(key: string, value: string, ttlSeconds?: number): Promise<void> {
  const redis = await getRedis();
  if (!redis) {
    memory.set(key, value, ttlSeconds);
    return;
  }
  try {
    if (ttlSeconds) await redis.set(key, value, "EX", ttlSeconds);
    else await redis.set(key, value);
  } catch {
    memory.set(key, value, ttlSeconds);
  }
}

export async function kvDel(key: string): Promise<void> {
  const redis = await getRedis();
  if (!redis) {
    memory.del(key);
    return;
  }
  try {
    await redis.del(key);
  } catch {
    memory.del(key);
  }
}

export async function kvGetJson<T>(key: string): Promise<T | null> {
  const raw = await kvGet(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function kvSetJson<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
  await kvSet(key, JSON.stringify(value), ttlSeconds);
}

/** Sliding-window counter used by the rate limiter (spec section 9). */
export async function slidingWindow(
  key: string,
  windowSeconds: number,
  limit: number,
): Promise<{ allowed: boolean; remaining: number; retryAfter: number }> {
  const redis = await getRedis();
  const windowMs = windowSeconds * 1000;
  if (!redis) return memory.sliding(key, windowMs, limit);
  try {
    const redisKey = `rl:${key}`;
    const now = Date.now();
    const pipeline = redis.pipeline();
    pipeline.zremrangebyscore(redisKey, 0, now - windowMs);
    pipeline.zcard(redisKey);
    const results = await pipeline.exec();
    const count = Number((results?.[1]?.[1] as number | undefined) ?? 0);
    if (count >= limit) {
      const oldest = await redis.zrange(redisKey, 0, 0, "WITHSCORES");
      const oldestScore = Number(oldest?.[1] ?? now);
      return {
        allowed: false,
        remaining: 0,
        retryAfter: Math.max(1, Math.ceil((oldestScore + windowMs - now) / 1000)),
      };
    }
    const member = `${now}:${Math.random().toString(36).slice(2, 8)}`;
    await redis
      .multi()
      .zadd(redisKey, now, member)
      .pexpire(redisKey, windowMs)
      .exec();
    return { allowed: true, remaining: Math.max(0, limit - count - 1), retryAfter: 0 };
  } catch {
    return memory.sliding(key, windowMs, limit);
  }
}

export async function pingRedis(): Promise<boolean> {
  const redis = await getRedis();
  if (!redis) return !redisEnabled();
  try {
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}

/** Test helper. */
export function resetMemoryStore(): void {
  memory.clear();
  client = null;
  connecting = null;
}
