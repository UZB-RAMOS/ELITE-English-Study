import { closeDataRequest } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ body: z.object({ state: z.enum(['DONE', 'DECLINED']) }), roles: ['SUPER_ADMIN'] }, async ({ user, params, body }) => {
  await closeDataRequest(db(), user, params.requestId!, body.state);
  return null;
});
