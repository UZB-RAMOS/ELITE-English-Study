import { submitListening } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ slug: z.string().max(80), answers: z.array(z.number().int().min(-1).max(9)).max(30) });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 20 }, ({ user, body: { slug, answers } }) =>
  submitListening(db(), user.id, slug, answers, economyConfig),
);
