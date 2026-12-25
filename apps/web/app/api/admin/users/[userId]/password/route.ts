import { giveAccess } from '@voyage/db';
import { api } from '@/lib/api';
import { accessBody } from '@/lib/admin/access';
import { db } from '@/lib/db';

/** Both are optional: without a login the old one stays, without a password one is made up. */
export const POST = api({ body: accessBody, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'], perMinute: 10 }, ({ user, params, body }) =>
  giveAccess(db(), user, params.userId!, body),
);
