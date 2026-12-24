import { cancelPremium } from '@voyage/db';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const DELETE = api({ roles: ['STUDENT'], perMinute: 10 }, async ({ user }) => {
  await cancelPremium(db(), user.id);
});
