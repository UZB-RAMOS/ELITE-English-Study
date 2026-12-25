import { getClassLock, getGameStats, getPlayMinutes, isStaff } from '@voyage/db';
import { economyConfig, formatTime, SOON_GAMES, WORD_GAMES } from '@voyage/shared';
import { ChessKnight, CircleDot, Grid3x3, Lightbulb, LockKeyhole, SquarePen } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PlayTime } from '@/components/features/games/play-time';
import { Duo } from '@/components/ui/duo';
import { Picture } from '@/components/ui/picture';
import { db } from '@/lib/db';
import { requireFeature } from '@/lib/features';
import { requireUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('games'))('title') });
const SOON_ICONS = { chess: ChessKnight, draughts: CircleDot, sudoku: Grid3x3, crossword: SquarePen, memory: Lightbulb };

export default async function GamesPage() {
  const user = await requireUser();
  await requireFeature('games');
  if (isStaff(user.role)) redirect('/games/live-quiz');
  const [t, stats, lock, minutes, open] = await Promise.all([
    getTranslations('games'),
    getGameStats(db(), user.id),
    getClassLock(db(), user.id),
    getPlayMinutes(db(), user.id),
    db().gameSession.findMany({ where: { userId: user.id, finished: false }, select: { game: true } }),
  ]);
  const unfinished = new Set(open.map((row) => row.game));
  const line = (game: (typeof WORD_GAMES)[number]) => {
    const row = stats.get(game);
    if (unfinished.has(game)) return t('status.continue');
    return row?.finished ? t('status.wins', { wins: row.wins, games: row.finished }) : t('status.new');
  };
  const { xpPerGame: xp, coinPerGame: coins, paidGamesPerDay: count } = economyConfig.games;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">{t('title')}</h1>
        <PlayTime minutes={minutes} counting={false} />
      </div>
      <p className="max-w-prose">{t('intro', { xp, coins, count })}</p>
      <p className={`card flex items-start gap-3 ${lock ? 'border-warning!' : ''}`} role={lock ? 'status' : undefined}>
        <Duo icon={LockKeyhole} className="size-6" />
        {lock ? t('lockedUntil', { time: formatTime(lock) }) : t('classRule')}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {[...WORD_GAMES, 'live-quiz' as const].map((game, index) => (
          <li key={game}>
            <Link href={`/games/${game}`} className="card hover:border-primary flex h-full flex-col gap-2 overflow-hidden p-0!">
              <Picture
                src={`/games/${game}.webp`}
                alt=""
                width={640}
                height={400}
                sizes="(min-width: 64rem) 22rem, 50vw"
                priority={index < 2}
                className="bg-surface-2 aspect-[8/5] w-full object-cover"
              />
              <span className="flex flex-1 flex-col gap-1 px-3 pb-3 sm:px-4 sm:pb-4">
                <span className="font-display text-lg font-bold">{t(`name.${game}`)}</span>
                <span className="text-muted text-sm max-sm:hidden">{t(`about.${game}`)}</span>
                <span className="mt-auto text-sm font-medium">{game === 'live-quiz' ? t('status.code') : line(game)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t('soon')}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SOON_GAMES.map((game) => {
            const Icon = SOON_ICONS[game];
            return (
              <li key={game} className="border-border-strong rounded-card text-muted flex items-center gap-3 border border-dashed p-4 font-medium">
                <Duo icon={Icon} className="size-6" />
                {t(`soonName.${game}`)}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
