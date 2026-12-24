import { checkIn } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ sessionId: z.string().max(40) });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 10 }, ({ user, body: { sessionId } }) => checkIn(db(), user.id, sessionId, economyConfig));
