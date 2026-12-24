import { submitAnswers } from '@voyage/db';
import { economyConfig, QUIZ_SECTIONS } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ kind: z.enum(QUIZ_SECTIONS), slug: z.string().max(80), answers: z.array(z.number().int().min(-1).max(9)).max(30) });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 20 }, ({ user, body: { kind, slug, answers } }) =>
  submitAnswers(db(), user.id, kind, slug, answers, economyConfig),
);
