import { saveSeason } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const title = z.string().trim().min(1).max(80);
/** The browser sends the time of Tashkent, as it is written in the field. */
const moment = z
  .string()
  .regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/)
  .transform((value) => new Date(`${value}:00+05:00`));
const body = z.object({
  titleUz: title,
  titleRu: title,
  titleEn: title,
  startsAt: moment,
  endsAt: moment,
  prizes: z
    .string()
    .transform((value) => value.split(',').map(Number))
    .pipe(z.array(z.number().int().min(0).max(10_000)).min(1).max(20)),
});
export const POST = api({ body, roles: ['SUPER_ADMIN'] }, async ({ user, params, body: input }) => ({
  id: await saveSeason(db(), user, params.seasonId === 'new' ? null : params.seasonId!, input),
}));
