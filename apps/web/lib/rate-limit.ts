import { env } from './env';
import { log } from './log';
import { memoryLimiter, redisLimiter, type Limiter, type Verdict } from './limiter';
import { perProcess } from './per-process';

const memory = perProcess('limiter', memoryLimiter);
let shared: Promise<Limiter> | undefined;

/** With REDIS_URL all web instances share one count; without it each process counts for itself, which is exact for one instance. */
const limiter = (): Promise<Limiter> | Limiter => {
  const url = env().REDIS_URL;
  return url ? (shared ??= redisLimiter(url)) : memory;
};
const guarded = async <T>(work: (limiter: Limiter) => Promise<T>): Promise<T> => {
  try {
    return await work(await limiter());
  } catch (error) {
    // A Redis failure must neither open the gates nor close the site.
    log.error('Shared rate limiter failed, counting in this process', { reason: error instanceof Error ? error.name : 'unknown' });
    return work(memory);
  }
};

export const hit = (key: string, limit: number, seconds: number): Promise<Verdict> => guarded((store) => store.hit(key, limit, seconds));
export const clearLimit = (key: string): Promise<void> => guarded((store) => store.clear(key));
