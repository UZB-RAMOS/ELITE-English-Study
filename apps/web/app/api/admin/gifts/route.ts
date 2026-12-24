import { giftCoins } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { STAFF } from '@/lib/session';

const body = z.object({
  userId: z.string().min(1).max(40),
  amount: z.number().int().min(1).max(economyConfig.dailyCaps.teacher),
  note: z.string().trim().min(1).max(200),
  requestKey: z.uuid(),
});
export const POST = api({ body, roles: STAFF }, async ({ user, body: gift }) => {
  await giftCoins(db(), user, gift, economyConfig);
  return null;
});
