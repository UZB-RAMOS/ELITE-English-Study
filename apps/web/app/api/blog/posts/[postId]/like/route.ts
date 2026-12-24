import { setLike } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const PUT = api({ body: z.object({ on: z.boolean() }), perMinute: 60 }, ({ user, params, body }) => setLike(db(), user.id, params.postId!, body.on));
