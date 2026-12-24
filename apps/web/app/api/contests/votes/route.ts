import { voteFor } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';

export const POST = api({ body: z.object({ teamId: z.string().max(40) }), roles: ['STUDENT'], perMinute: 20 }, async ({ user, body }) => {
  await assertFeature('contests');
  await voteFor(db(), user.id, body.teamId);
  return null;
});
