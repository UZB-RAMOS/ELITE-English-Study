import { skipLevel } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ target: z.number().int().min(2).max(10) });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 10 }, ({ user, body: { target } }) => skipLevel(db(), user.id, target, economyConfig));
