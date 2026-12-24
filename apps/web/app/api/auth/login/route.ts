import { searchKey } from '@voyage/shared';
import { hash, verify } from '@node-rs/argon2';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { clearLimit, hit } from '@/lib/rate-limit';
import { homeOf } from '@/lib/session';
import { signInAs } from '@/lib/sign-in';

const body = z.object({ login: z.string().trim().min(1).max(64), password: z.string().min(1).max(200) });
let decoy: Promise<string> | undefined;
/** Each step waits longer: 5 tries in 5 minutes, 10 in an hour, 20 in a day. */
const STEPS = [
  ['short', 5, 300],
  ['hour', 10, 3_600],
  ['day', 20, 86_400],
] as const;

export const POST = api({ public: true, body }, async ({ body: { login, password }, request }) => {
  const loginKey = searchKey(login);
  const keys = STEPS.map(([name, max, seconds]) => ({ key: `login:${name}:${loginKey}`, max, seconds }));
  for (const { key, max, seconds } of keys) {
    const limit = await hit(key, max, seconds);
    if (!limit.ok) throw new ApiError('RATE_LIMITED', undefined, limit.retryAfter);
  }
  const phone = login.replace(/[^\d]/g, '');
  const user = await db().user.findFirst({
    where: { active: true, OR: [{ loginKey }, ...(phone.length >= 9 ? [{ phone }] : [])] },
  });
  // An unknown login costs the same time as a wrong password, so accounts cannot be discovered.
  const passwordHash = user?.passwordHash ?? (await (decoy ??= hash('decoy')));
  const valid = await verify(passwordHash, password);
  if (!user || !valid) throw new ApiError('BAD_CREDENTIALS');

  await Promise.all(keys.map(({ key }) => clearLimit(key)));
  await signInAs(user, request);
  return { home: homeOf(user.role) };
});
