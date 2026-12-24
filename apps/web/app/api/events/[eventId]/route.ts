import { joinEvent, leaveEvent } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';

export const PUT = api({ body: z.object({ join: z.boolean() }), roles: ['STUDENT'], perMinute: 20 }, async ({ user, params, body }) => {
  await assertFeature('events');
  await (body.join ? joinEvent : leaveEvent)(db(), user.id, params.eventId!);
  return null;
});
