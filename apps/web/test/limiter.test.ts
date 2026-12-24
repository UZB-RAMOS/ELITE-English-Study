import { expect, test } from 'vitest';
import { memoryLimiter, redisLimiter } from '../lib/limiter';

test('the memory limiter counts per key and forgets after the window', async () => {
  let now = 0;
  const limiter = memoryLimiter(() => now);
  expect(await limiter.hit('a', 2, 10)).toEqual({ ok: true, retryAfter: 10 });
  await limiter.hit('a', 2, 10);
  now = 4000;
  expect(await limiter.hit('a', 2, 10)).toEqual({ ok: false, retryAfter: 6 });
  expect((await limiter.hit('b', 2, 10)).ok).toBe(true);
  now = 10_000;
  expect((await limiter.hit('a', 2, 10)).ok).toBe(true);
  await limiter.clear('a');
  expect((await limiter.hit('a', 1, 10)).ok).toBe(true);
});

test('without a server the Redis limiter rejects instead of waiting', async () => {
  const limiter = await redisLimiter('redis://127.0.0.1:1');
  await expect(limiter.hit('a', 1, 10)).rejects.toThrow();
  limiter.close();
}, 10_000);

// Runs in CI, where a real Redis is available.
test.skipIf(!process.env.TEST_REDIS_URL)('the Redis limiter shares one count between instances', async () => {
  const [first, second] = await Promise.all([redisLimiter(process.env.TEST_REDIS_URL!), redisLimiter(process.env.TEST_REDIS_URL!)]);
  const key = `test:${Date.now()}`;
  expect(await first.hit(key, 2, 5)).toEqual({ ok: true, retryAfter: 5 });
  expect((await second.hit(key, 2, 5)).ok).toBe(true);
  expect((await first.hit(key, 2, 5)).ok).toBe(false);
  await second.clear(key);
  expect((await first.hit(key, 2, 5)).ok).toBe(true);
  first.close();
  second.close();
});
