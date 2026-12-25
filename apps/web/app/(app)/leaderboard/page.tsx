import { BOARDS, getLastSeason, getLoadouts, getMyRank, getSeason, type Board } from '@voyage/db';
import { formatNumber, formatTime, titleOf } from '@voyage/shared';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { RatingList } from '@/components/features/rating-list';
import { Coins } from '@/components/ui/coins';
import { CoinGlyph } from '@/components/ui/glyphs';
import { Countdown } from '@/components/ui/countdown';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { features } from '@/lib/features';
import { getSnapshot } from '@/lib/rating';
import { requireUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('leaderboard'))('title') });

export default async function LeaderboardPage({ searchParams }: PageProps<'/leaderboard'>) {
  const [user, { tab }, t, locale, flags] = [
    await requireUser(),
    await searchParams,
    await getTranslations('leaderboard'),
    await getLocale(),
    await features(),
  ];
  const boards = BOARDS.filter((item) => (item === 'BATTLE' ? flags.battle : item === 'TYPING' ? flags.typing : true));
  const board: Board = boards.find((item) => item.toLowerCase() === tab) ?? 'XP';
  const [season, last, enrollment] = await Promise.all([
    board === 'SEASON' ? getSeason(db()) : null,
    board === 'SEASON' ? getLastSeason(db()) : null,
    db().enrollment.findFirst({ where: { userId: user.id, active: true }, orderBy: { createdAt: 'asc' }, select: { groupId: true } }),
  ]);
  const scope = {
    season,
    groupId: board === 'GROUP' ? (enrollment?.groupId ?? null) : undefined,
    branchId: board === 'BRANCH' ? user.branchId : undefined,
  };
  const missing = (board === 'GROUP' && !enrollment) || (board === 'SEASON' && !season);
  const snapshot = getSnapshot(board, scope);
  const [rows, me] = missing ? [[], null] : await Promise.all([snapshot.rows, user.role === 'STUDENT' ? getMyRank(db(), board, scope, user.id) : null]);
  const loadouts = await getLoadouts(db(), [...rows.map((row) => row.userId), user.id]);
  return (
    <div className="space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <LinkTabs
        label={t('title')}
        tabs={boards.map((item) => ({ href: `/leaderboard?tab=${item.toLowerCase()}`, label: t(`tab.${item}`), active: item === board }))}
      />
      {season && (
        <section className="tile poster-bronze space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 className="text-3xl font-bold">{t('season', { number: season.number, title: titleOf(season, locale) })}</h2>
            <p className="text-lg font-semibold">
              {t.rich('ends', {
                time: () => (
                  <Countdown until={season.endsAt.getTime()} minutes={Math.max(0, Math.ceil((season.endsAt.getTime() - new Date().getTime()) / 60_000))} />
                ),
              })}
            </p>
          </div>
          <ul aria-label={t('prizes')} className="flex flex-wrap gap-2">
            {season.prizes.map((coins, index) => (
              <li key={index} className="bg-surface-2 rounded-control inline-flex min-h-10 items-center gap-2 px-3 font-semibold">
                <CoinGlyph className="size-5" />
                {t('prize', { place: index + 1, coins: formatNumber(coins) })}
              </li>
            ))}
          </ul>
        </section>
      )}
      {rows.length === 0 ? (
        <Empty text={missing ? t(board === 'GROUP' ? 'noGroup' : 'none') : t('empty')} />
      ) : (
        <RatingList board={board} rows={rows} me={me} myId={user.id} loadouts={loadouts} />
      )}
      <p className="text-muted text-sm">
        {t('ties')} {!missing && t('updated', { time: formatTime(new Date(snapshot.at)) })}
      </p>
      {last && last.results.length > 0 && (
        <section className="card space-y-2">
          <h2 className="text-lg font-bold">{t('last')}</h2>
          <ol className="divide-border divide-y">
            {last.results
              .filter((row) => row.prize > 0)
              .map((row) => (
                <li key={row.id} className="flex min-h-11 items-center justify-between gap-3">
                  <span>
                    {row.rank}. {row.user.publicName}
                  </span>
                  <span className="font-semibold">
                    <Coins count={row.prize} plus />
                  </span>
                </li>
              ))}
          </ol>
        </section>
      )}
    </div>
  );
}
