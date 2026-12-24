import { savePrivacy } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({ nameMode: z.enum(['INITIAL', 'INITIALS', 'NICKNAME']), nickname: z.string().trim().max(20).nullable(), publicProfile: z.boolean() });
export const PUT = api({ body, roles: ['STUDENT'], perMinute: 10 }, ({ user, body: input }) =>
  savePrivacy(db(), user.id, { ...input, nickname: input.nickname || null }),
);
