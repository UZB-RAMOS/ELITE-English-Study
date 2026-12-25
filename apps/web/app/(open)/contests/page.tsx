import { economyConfig, formatNumber, formatShortDate, pick, titleOf } from '@voyage/shared';
import { Clapperboard, Mic, MessagesSquare, SpellCheck, type LucideIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Duo } from '@/components/ui/duo';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { requireFeature } from '@/lib/features';
import { publicPage } from '@/lib/seo';
import { currentUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> =>
  publicPage({
    path: '/contests',
    title: (await getTranslations('nav'))('contests'),
    description: (await getTranslations('seo'))('contest'),
    image: 'contest',
  });
const ICONS: Record<'SPEAKING' | 'SPELLING_BEE' | 'DEBATE' | 'VIDEO', LucideIcon> = {
  SPEAKING: Mic,
  SPELLING_BEE: SpellCheck,
  DEBATE: MessagesSquare,
  VIDEO: Clapperboard,
};

export default async function ContestsPage() {
  await requireFeature('contests');
  const [user, contests, t, common, locale] = await Promise.all([
    currentUser(),
    db().contest.findMany({ orderBy: { startsAt: 'desc' }, take: 60 }),
    getTranslations('contest'),
    getTranslations('common'),
    getLocale(),
  ]);
  const groups = [
    ['current', contests.filter((item) => item.phase !== 'RESULTS')],
    ['finished', contests.filter((item) => item.phase === 'RESULTS')],
  ] as const;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">{t('title')}</h1>
          <p className="text-muted">{t('subtitle')}</p>
        </div>
        {user?.role === 'STUDENT' && (
          <Link href="/contests/certificates" className="text-accent inline-flex min-h-11 items-center font-medium">
            {t('certificates')}
          </Link>
        )}
      </div>
      {contests.length === 0 && <Empty text={t('none')} />}
      {groups.map(
        ([name, items]) =>
          items.length > 0 && (
            <section key={name} className="space-y-3">
              <h2 className="text-xl font-bold">{t(name)}</h2>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
                {items.map((contest) => {
                  const Icon = ICONS[contest.kind];
                  const prize = (contest.prizes.length ? contest.prizes : economyConfig.contest.prizes)[0]!;
                  return (
                    <li key={contest.id}>
                      <Link href={`/contests/${contest.slug}`} className="card hover:bg-surface-2 flex h-full gap-4">
                        <span className="bg-accent text-accent-contrast rounded-card grid size-14 shrink-0 place-items-center">
                          <Duo icon={Icon} className="size-8" />
                        </span>
                        <span className="min-w-0 flex-1 space-y-1">
                          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <strong className="text-lg">{titleOf(contest, locale)}</strong>
                            <span className="bg-surface-2 rounded-control px-2.5 py-0.5 text-sm font-semibold">{t(`phase.${contest.phase}.short`)}</span>
                          </span>
                          <span className="text-muted line-clamp-2 block">{pick(contest, 'description', locale)}</span>
                          <span className="block text-sm font-medium">
                            {t('dates', { from: formatShortDate(contest.startsAt), to: formatShortDate(contest.endsAt) })}
                          </span>
                          <span className="block text-sm">
                            {contest.maxTeam > 1 ? t('teamSize', { min: contest.minTeam, max: contest.maxTeam }) : t('solo')}
                            {prize > 0 && <span className="text-coin font-semibold">, {t('firstPrize', { coins: formatNumber(prize) })}</span>}
                          </span>
                          {contest.sample && <span className="text-muted block text-sm">{common('sample')}</span>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
