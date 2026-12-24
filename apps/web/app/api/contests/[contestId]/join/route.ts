import { joinTeam } from '@voyage/db';
import { TEAM_ROLES } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';

/** Few attempts per minute: a six-digit code must not be found by guessing. */
export const POST = api(
  { body: z.object({ code: z.string().regex(/^\d{6}$/), role: z.enum(TEAM_ROLES) }), roles: ['STUDENT'], perMinute: 6 },
  async ({ user, params, body }) => {
    await assertFeature('contests');
    await joinTeam(db(), user.id, params.contestId!, body.code, body.role);
    return null;
  },
);
