import { moderateItem } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { STAFF } from '@/lib/session';

const body = z.object({ targetType: z.enum(['POST', 'COMMENT']), targetId: z.string().max(40), state: z.enum(['VISIBLE', 'HIDDEN']) });
export const POST = api({ body, roles: STAFF }, async ({ user, body: input }) => {
  await moderateItem(db(), user, input.targetType, input.targetId, input.state);
  return null;
});
