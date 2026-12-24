import { answerPlacement } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ questionId: z.string().max(40), option: z.number().int().min(0).max(9) });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 60 }, ({ user, body: { questionId, option } }) =>
  answerPlacement(db(), user.id, questionId, option, economyConfig),
);
