import { removeSolo, saveSolo } from '@voyage/db';
import { CEFR_LEVELS, TEAM_ROLES } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';

const body = z.object({ role: z.enum(TEAM_ROLES), level: z.enum(CEFR_LEVELS), notes: z.string().trim().max(300) });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 10 }, async ({ user, params, body: input }) => {
  await assertFeature('contests');
  await saveSolo(db(), user.id, params.contestId!, input);
  return null;
});
export const DELETE = api({ roles: ['STUDENT'] }, async ({ user, params }) => {
  await removeSolo(db(), user.id, params.contestId!);
  return null;
});
