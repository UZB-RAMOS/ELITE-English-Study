import { hash, verify } from '@node-rs/argon2';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { endOtherSessions } from '@/lib/session';

const body = z.object({ current: z.string().min(1).max(200), next: z.string().min(8).max(200) });

/** Other devices are signed out, so a stolen session does not survive a password change. */
export const POST = api({ body, perMinute: 5 }, async ({ user, body: { current, next } }) => {
  const { passwordHash } = await db().user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verify(passwordHash, current))) throw new ApiError('WRONG_PASSWORD');
  // A password that somebody handed out is known to two people, so it has to change.
  if (next === current) throw new ApiError('SAME_PASSWORD');
  await db().user.update({ where: { id: user.id }, data: { passwordHash: await hash(next), mustChangePassword: false } });
  await endOtherSessions(user.id);
});
