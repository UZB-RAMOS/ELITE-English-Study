import { saveRecording } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { speech } from '@/lib/providers/speech';
import { fileExtension, MIME, ownsFile, storage } from '@/lib/storage';

const body = z.object({
  slug: z.string().max(80),
  fileKey: z.string().max(120),
  seconds: z
    .number()
    .min(0)
    .max(economyConfig.recordings.maxSeconds + 5),
  consent: z.boolean(),
});
/** The voice is already in the private storage. Here it becomes a recording with a consent, a score and an end date. */
export const POST = api({ body, roles: ['STUDENT'], perMinute: 10 }, async ({ user, body: { slug, fileKey, seconds, consent } }) => {
  await assertFeature('speaking');
  if (!ownsFile(user.id, fileKey)) throw new ApiError('NOT_FOUND');
  if (!consent) {
    await storage().remove(fileKey);
    throw new ApiError('CONSENT_NEEDED');
  }
  const task = await db().practiceTask.findUnique({ where: { slug }, select: { bodyEn: true } });
  const provider = speech();
  const voice = provider && (await storage().get(fileKey));
  const score = provider && voice ? await provider.score(voice, task?.bodyEn ?? '') : null;
  const mime = MIME[fileExtension(fileKey)] ?? 'application/octet-stream';
  return saveRecording(
    db(),
    user.id,
    { slug, fileKey, mime, seconds: Math.round(Math.min(seconds, economyConfig.recordings.maxSeconds)), consent, score },
    economyConfig,
  );
});
