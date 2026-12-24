import { setParentConsent } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ body: z.object({ given: z.boolean() }), roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] }, async ({ user, params, body }) => {
  await setParentConsent(db(), user, params.userId!, body.given);
  return null;
});
