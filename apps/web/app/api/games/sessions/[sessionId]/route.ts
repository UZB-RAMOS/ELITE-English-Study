import { actGame } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { gameForBrowser } from '@/lib/games';

/** One guess, letter, pair or answer. The rules run on the server; the answer of the game never travels before its end. */
export const POST = api({ body: z.object({ action: z.string().min(1).max(200) }), roles: ['STUDENT'], perMinute: 120 }, async ({ user, params, body }) => {
  await assertFeature('games');
  return gameForBrowser(await actGame(db(), user.id, params.sessionId!, body.action, economyConfig));
});
