import { setFlag } from '@voyage/db';
import { FLAGS } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { forgetFeatures } from '@/lib/features';

export const PUT = api({ body: z.object({ key: z.enum(FLAGS), enabled: z.boolean() }), roles: ['SUPER_ADMIN'] }, async ({ user, body: { key, enabled } }) => {
  await setFlag(db(), user, key, enabled);
  forgetFeatures();
  return null;
});
