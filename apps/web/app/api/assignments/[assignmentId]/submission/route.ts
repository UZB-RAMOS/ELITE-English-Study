import { submitHomework } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { ownsFile, storage } from '@/lib/storage';

const body = z.object({
  text: z.string().trim().max(economyConfig.uploads.noteMax),
  link: z.union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)]),
  file: z.object({ key: z.string().max(120), name: z.string().trim().min(1).max(120) }).nullable(),
});
/** A student may replace the answer until it is graded. The file that it replaces is removed. */
export const POST = api({ body, roles: ['STUDENT'], perMinute: 20 }, async ({ user, params, body: { text, link, file } }) => {
  if (file && !ownsFile(user.id, file.key)) throw new ApiError('NOT_FOUND');
  const { id, replaced } = await submitHomework(db(), user.id, { assignmentId: params.assignmentId!, text, link: link || null, file }, economyConfig);
  if (replaced) await storage().remove(replaced);
  return { id };
});
