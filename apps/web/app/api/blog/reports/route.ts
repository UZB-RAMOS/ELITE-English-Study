import { reportItem } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ targetType: z.enum(['POST', 'COMMENT']), targetId: z.string().max(40), reason: z.enum(['RUDE', 'PRIVATE', 'SPAM', 'OTHER']) });
export const POST = api({ body, perMinute: 10 }, async ({ user, body: input }) => {
  await reportItem(db(), user.id, input, economyConfig);
  return null;
});
