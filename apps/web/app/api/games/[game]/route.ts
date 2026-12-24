import { startGame } from '@voyage/db';
import { WORD_GAMES } from '@voyage/shared';
import { getLocale } from 'next-intl/server';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { gameForBrowser } from '@/lib/games';

export const POST = api({ roles: ['STUDENT'], perMinute: 20 }, async ({ user, params }) => {
  await assertFeature('games');
  const game = WORD_GAMES.find((item) => item === params.game);
  if (!game) throw new ApiError('NOT_FOUND');
  return gameForBrowser(await startGame(db(), user.id, game, await getLocale()));
});
