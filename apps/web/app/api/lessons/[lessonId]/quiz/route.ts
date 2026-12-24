import { submitQuiz } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ answers: z.record(z.string().max(40), z.array(z.string().max(300)).max(20)) });
/** Right answers leave the server only after the attempt is stored. */
export const POST = api({ body, roles: ['STUDENT'], perMinute: 10 }, ({ user, params, body: { answers } }) =>
  submitQuiz(db(), user.id, params.lessonId!, answers, economyConfig),
);
