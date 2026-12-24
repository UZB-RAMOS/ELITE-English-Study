import { randomUUID } from 'node:crypto';
import { getGhost, prepareRun, TypingMode, type TypingRun } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { mediaUrl } from '@/lib/media';
import { seal } from '@/lib/signed';

const body = z.object({ mode: z.enum(TypingMode), key: z.string().max(40).optional(), seconds: z.number().int().optional() });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 40 }, async ({ user, body: request }) => {
  await assertFeature('typing');
  const { audioKey = null, ...prepared } = await prepareRun(db(), user.id, request, economyConfig);
  const run: TypingRun = { ...prepared, id: randomUUID(), startedAt: Date.now() };
  return {
    token: seal('typing', run),
    text: run.text,
    seconds: run.seconds,
    audio: mediaUrl(audioKey),
    ghost: request.key === 'ghost' ? await getGhost(db(), user.id) : null,
  };
});
