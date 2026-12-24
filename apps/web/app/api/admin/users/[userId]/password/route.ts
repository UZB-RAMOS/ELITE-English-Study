import { resetPassword } from '@voyage/db';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'], perMinute: 10 }, async ({ user, params }) => ({
  password: await resetPassword(db(), user, params.userId!),
}));
