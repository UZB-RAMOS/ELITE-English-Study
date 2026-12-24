import { finishRun, type TypingRun } from '@voyage/db';
import { economyConfig, type Keystroke } from '@voyage/shared';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { unseal } from '@/lib/signed';

const key = z.tuple([z.number().int().min(0).max(600_000), z.string().min(1).max(4)]);
export const POST = api(
  { body: z.object({ token: z.string().max(20_000), log: z.array(key).max(6_000) }), roles: ['STUDENT'], perMinute: 40 },
  async ({ user, body }) => {
    const run = unseal<TypingRun>('typing', body.token);
    if (!run || run.userId !== user.id) throw new ApiError('BAD_REQUEST');
    return finishRun(db(), run, body.log as unknown as Keystroke[], economyConfig);
  },
);
