import { answerInvitation } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ body: z.object({ accept: z.boolean() }), roles: ['STUDENT'] }, async ({ user, params, body }) => {
  await answerInvitation(db(), user.id, params.invitationId!, body.accept);
  return null;
});
