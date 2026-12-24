import { buyProduct } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ productId: z.string().max(40), requestKey: z.uuid() });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 20 }, async ({ user, body: input }) => {
  const { code } = await buyProduct(db(), { userId: user.id, ...input }, economyConfig);
  return { code };
});
