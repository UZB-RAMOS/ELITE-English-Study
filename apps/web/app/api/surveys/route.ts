import { submitSurvey } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({
  sessionId: z.string().min(1).max(40),
  stars: z.number().int().min(1).max(5),
  understood: z.boolean(),
  interesting: z.boolean(),
  comment: z.string().trim().max(2000),
});
export const POST = api({ body, roles: ['STUDENT'] }, ({ user, body: input }) => submitSurvey(db(), user.id, input, economyConfig));
