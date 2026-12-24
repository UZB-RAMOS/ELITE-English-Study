import { moderateText } from '@voyage/shared';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';

/** Other students read the text, so contact details and rude words are refused at once. Names are changed by staff. */
export const PATCH = api({ body: z.object({ bio: z.string().trim().max(160) }) }, async ({ user, body: { bio } }) => {
  if (moderateText(bio).length) throw new ApiError('TEXT_REJECTED');
  await db().user.update({ where: { id: user.id }, data: { bio } });
  return null;
});
