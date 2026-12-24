import { answerCard } from '@voyage/db';
import { CARD_ANSWERS, economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ wordId: z.string().max(40), answer: z.enum(CARD_ANSWERS) });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 120 }, ({ user, body: { wordId, answer } }) =>
  answerCard(db(), user.id, wordId, answer, economyConfig),
);
