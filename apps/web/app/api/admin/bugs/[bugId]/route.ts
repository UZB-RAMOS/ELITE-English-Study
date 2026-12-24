import { audit } from '@voyage/db';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ body: z.object({ state: z.enum(['UPHELD', 'DISMISSED']) }), roles: ['SUPER_ADMIN'] }, async ({ user, params, body }) => {
  const changed = await db().bugReport.updateMany({ where: { id: params.bugId!, state: 'OPEN' }, data: body });
  if (!changed.count) throw new ApiError('INVALID_STATE');
  await audit(db(), { actorId: user.id, action: body.state, targetType: 'BugReport', targetId: params.bugId! });
  return null;
});
