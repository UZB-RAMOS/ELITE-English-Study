import { log } from './log';

export interface Verdict {
  ok: boolean;
  retryAfter: number;
}
/** Fixed windows: at most `limit` hits for one key in `seconds`. */
export interface Limiter {
  hit: (key: string, limit: number, seconds: number) => Promise<Verdict>;
  clear: (key: string) => Promise<void>;
}
const MAX_KEYS = 50_000;

export const memoryLimiter = (clock: () => number = Date.now): Limiter => {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return {
    hit: async (key, limit, seconds) => {
      const now = clock();
      if (windows.size > MAX_KEYS) for (const [name, value] of windows) if (value.resetAt <= now) windows.delete(name);
      const current = windows.get(key);
      const window = current && current.resetAt > now ? current : { count: 0, resetAt: now + seconds * 1000 };
      window.count += 1;
      windows.set(key, window);
      return { ok: window.count <= limit, retryAfter: Math.ceil((window.resetAt - now) / 1000) };
    },
    clear: async (key) => {
      windows.delete(key);
    },
  };
};

const PREFIX = 'voyage:limit:';
/** Needs Redis 7 or newer (PEXPIRE with NX). Commands fail at once while the connection is down, so requests never wait for it. */
export const redisLimiter = async (url: string): Promise<Limiter & { close: () => void }> => {
  const { createClient } = await import('redis');
  const client = createClient({ url, disableOfflineQueue: true, socket: { connectTimeout: 3000 } });
  client.on('error', (error: Error) => log.error('Redis error', { reason: error.name }));
  // The client keeps reconnecting by itself; until then every call rejects and the caller falls back.
  await Promise.race([client.connect().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 3000).unref())]);
  return {
    hit: async (key, limit, seconds) => {
      const name = PREFIX + key;
      const [count, , left] = await client
        .multi()
        .incr(name)
        .pExpire(name, seconds * 1000, 'NX')
        .pTTL(name)
        .execTyped();
      return { ok: Number(count) <= limit, retryAfter: Math.max(1, Math.ceil(Number(left) / 1000)) };
    },
    clear: async (key) => {
      await client.del(PREFIX + key);
    },
    close: () => client.destroy(),
  };
};
