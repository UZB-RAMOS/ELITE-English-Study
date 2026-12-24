import { saveWriting } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ slug: z.string().max(80), text: z.string().trim().min(1).max(10_000) });
export const POST = api({ body, roles: ['STUDENT'], perMinute: 10 }, ({ user, body: { slug, text } }) => saveWriting(db(), user.id, slug, text, economyConfig));
