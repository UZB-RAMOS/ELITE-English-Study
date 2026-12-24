import { confirmTeamByStaff, publishResults, scoreTeam, setContestPhase } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('phase'), phase: z.enum(['REGISTRATION', 'EVENT_DAY', 'VOTING']) }),
  z.object({ action: z.literal('publish') }),
  z.object({ action: z.literal('score'), teamId: z.string().max(40), score: z.number().min(0).max(1000) }),
  z.object({ action: z.literal('confirm'), teamId: z.string().max(40), confirmed: z.boolean() }),
]);
export const POST = api({ body, roles: ['SUPER_ADMIN'] }, async ({ user, params, body: input }) => {
  switch (input.action) {
    case 'phase':
      await setContestPhase(db(), user, params.eventId!, input.phase);
      break;
    case 'publish':
      await publishResults(db(), user, params.eventId!, economyConfig);
      break;
    case 'score':
      await scoreTeam(db(), user, input.teamId, input.score);
      break;
    case 'confirm':
      await confirmTeamByStaff(db(), user, input.teamId, input.confirmed);
  }
  return null;
});
