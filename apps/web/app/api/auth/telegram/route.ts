import { spendTelegramToken } from '@voyage/db';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { hit } from '@/lib/rate-limit';
import { homeOf } from '@/lib/session';
import { signInAs } from '@/lib/sign-in';
import { telegramReady } from '@/lib/telegram';

/** The second half of signing in through the bot: the one-time token from its message opens a session. */
export const POST = api({ public: true, body: z.object({ token: z.string().regex(/^[\w-]{32}$/) }) }, async ({ body, request }) => {
  if (!telegramReady()) throw new ApiError('NOT_CONFIGURED');
  const limit = await hit('login-telegram', 120, 60);
  if (!limit.ok) throw new ApiError('RATE_LIMITED', undefined, limit.retryAfter);
  const user = await spendTelegramToken(db(), body.token, 'login');
  if (!user?.telegramId) throw new ApiError('TOO_LATE');
  const account = await db().user.findUniqueOrThrow({ where: { id: user.id } });
  await signInAs(account, request);
  return { home: homeOf(account.role) };
});
