import { requestExtraClass } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ topic: z.string().trim().min(3).max(200), startsAt: z.coerce.date() });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 10 }, ({ user, body: input }) => requestExtraClass(db(), user.id, input));
