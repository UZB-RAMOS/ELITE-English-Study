import { answerExtraClass } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { STAFF } from '@/lib/session';

const body = z.object({ state: z.enum(['APPROVED', 'DECLINED', 'DONE']), reply: z.string().trim().max(200) });
export const POST = api({ body, roles: STAFF }, async ({ user, params, body: input }) => {
  await answerExtraClass(db(), user, params.classId!, input);
  return null;
});
