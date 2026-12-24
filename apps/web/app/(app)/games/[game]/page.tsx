import { getClassLock, getPlayMinutes, getSavedGame } from '@voyage/db';
import { formatTime, WORD_GAMES } from '@voyage/shared';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PlayTime } from '@/components/features/games/play-time';
import { WordGame } from '@/components/features/games/word-game';
import { Empty } from '@/components/ui/empty';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { db } from '@/lib/db';
import { requireFeature } from '@/lib/features';
import { gameForBrowser } from '@/lib/games';
import { requireStudent } from '@/lib/session';

type Props = PageProps<'/games/[game]'>;
const find = async (params: Props['params']) => {
  const { game } = await params;
  return WORD_GAMES.find((item) => item === game);
};
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const game = await find(params);
  return game ? { title: (await getTranslations('games'))(`name.${game}`) } : {};
};

export default async function GamePage({ params }: Props) {
  const [user, game, t] = [await requireStudent(), await find(params), await getTranslations('games')];
  await requireFeature('games');
  if (!game) return <NotFoundTile />;
  const [lock, minutes, saved] = await Promise.all([getClassLock(db(), user.id), getPlayMinutes(db(), user.id), getSavedGame(db(), user.id, game)]);
  return (
    <div className="max-w-3xl space-y-3">
      <Link href="/games" className="text-accent inline-flex min-h-11 items-center gap-1 font-medium">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t('allGames')}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">{t(`name.${game}`)}</h1>
        <PlayTime minutes={minutes} counting={!lock} locks />
      </div>
      {lock ? <Empty text={t('lockedUntil', { time: formatTime(lock) })} /> : <WordGame key={game} game={game} saved={saved && gameForBrowser(saved)} />}
      <details className="card">
        <summary className="min-h-11 cursor-pointer content-center font-bold">{t('rules')}</summary>
        <p className="text-muted max-w-prose">{t(`rule.${game}`)}</p>
      </details>
    </div>
  );
}
