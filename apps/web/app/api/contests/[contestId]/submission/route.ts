import { saveSubmission } from '@voyage/db';
import { isAllowedLink, MAX_IMAGES } from '@voyage/shared';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { fileExtension, isFileKey, MIME, ownsFile } from '@/lib/storage';

const body = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(3000),
  link: z
    .url({ protocol: /^https$/ })
    .max(300)
    .refine(isAllowedLink)
    .nullable(),
  images: z.array(z.string().refine(isFileKey)).max(MAX_IMAGES),
  audioKey: z.string().max(120).nullable(),
  consent: z.boolean(),
  final: z.boolean(),
});
const mimeOf = (key: string) => MIME[fileExtension(key)] ?? '';
export const PUT = api({ body, roles: ['STUDENT'], perMinute: 20 }, async ({ user, params, body: { final, audioKey, consent, ...input } }) => {
  await assertFeature('contests');
  const contestId = params.contestId!;
  // A picture must belong to the sender or be in the saved work of the same team already.
  const saved = await db().contestSubmission.findFirst({
    where: { team: { eventId: contestId, members: { some: { userId: user.id } } } },
    select: { images: true },
  });
  const strange = input.images.some((key) => !mimeOf(key).startsWith('image/') || (!ownsFile(user.id, key) && !saved?.images.includes(key)));
  if (strange || (audioKey && (!ownsFile(user.id, audioKey) || !/^(audio|video)\//.test(mimeOf(audioKey))))) throw new ApiError('FILE_REJECTED');
  if (audioKey && !consent) throw new ApiError('CONSENT_NEEDED');
  return saveSubmission(db(), user.id, contestId, { ...input, audio: audioKey ? { key: audioKey, mime: mimeOf(audioKey) } : null }, final);
});
