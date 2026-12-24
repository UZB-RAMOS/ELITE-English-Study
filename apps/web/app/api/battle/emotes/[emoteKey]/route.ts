import { buyEmote } from '@voyage/db';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ roles: ['STUDENT'] }, async ({ user, params }) => {
  await buyEmote(db(), user.id, params.emoteKey!);
  return null;
});
