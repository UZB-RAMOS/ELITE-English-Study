import { inviteToTeam } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';

export const POST = api({ body: z.object({ userId: z.string().max(40) }), roles: ['STUDENT'], perMinute: 20 }, async ({ user, params, body }) => {
  await assertFeature('contests');
  await inviteToTeam(db(), user.id, params.contestId!, body.userId);
  return null;
});
