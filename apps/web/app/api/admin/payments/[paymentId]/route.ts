import { markRefunded } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ body: z.object({ note: z.string().trim().min(3).max(200) }), roles: ['SUPER_ADMIN'] }, async ({ user, params, body }) => {
  await markRefunded(db(), user, params.paymentId!, body.note, economyConfig);
  return null;
});
