import { linkParent } from '@voyage/db';
import { searchKey } from '@voyage/shared';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api(
  { body: z.object({ login: z.string().trim().min(1).max(40), on: z.boolean().default(true) }), roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  async ({ user, params, body: { login, on } }) => {
    const parent = await db().user.findUnique({ where: { loginKey: searchKey(login) }, select: { id: true } });
    if (!parent) throw new ApiError('NOT_FOUND');
    await linkParent(db(), user, parent.id, params.userId!, on);
    return null;
  },
);
