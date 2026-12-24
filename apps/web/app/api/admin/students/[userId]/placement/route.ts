import { overrideLevel } from '@voyage/db';
import { CEFR_LEVELS } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { STAFF } from '@/lib/session';

const body = z.union([z.object({ cefr: z.enum(CEFR_LEVELS) }), z.object({ action: z.enum(['SKIP', 'REPEAT']) })]);
export const POST = api({ body, roles: STAFF }, async ({ user, params, body: input }) => {
  await overrideLevel(db(), user, params.userId!, 'cefr' in input ? { cefr: input.cefr } : input.action);
  return null;
});
