import { enterSolo } from '@voyage/db';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';

export const POST = api({ roles: ['STUDENT'], perMinute: 10 }, async ({ user, params }) => {
  await assertFeature('contests');
  return enterSolo(db(), user.id, params.contestId!);
});
