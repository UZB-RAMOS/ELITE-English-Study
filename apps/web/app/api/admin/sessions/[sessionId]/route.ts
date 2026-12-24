import { moveSession } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ day: z.iso.date(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) });
/** The day and the time are those of the wall clock in Tashkent. */
export const PUT = api({ body, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] }, async ({ user, params, body: { day, time } }) => {
  await moveSession(db(), user, params.sessionId!, new Date(`${day}T${time}:00+05:00`));
  return null;
});
