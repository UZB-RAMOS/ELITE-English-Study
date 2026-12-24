import { setEmoteSlots } from '@voyage/db';
import { EMOTE_SLOTS } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const PUT = api(
  { body: z.object({ slots: z.array(z.string().max(40).nullable()).length(EMOTE_SLOTS) }), roles: ['STUDENT'] },
  async ({ user, body }) => {
    await setEmoteSlots(db(), user.id, body.slots);
    return null;
  },
);
