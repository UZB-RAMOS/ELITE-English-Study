import { planSessions } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api(
  { body: z.object({ weeks: z.number().int().min(1).max(26) }), roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  async ({ user, params, body }) => ({
    added: await planSessions(db(), user, params.groupId!, body.weeks),
  }),
);
