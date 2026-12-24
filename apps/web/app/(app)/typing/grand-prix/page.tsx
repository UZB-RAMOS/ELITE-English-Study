import { getPrixStage, getPrixTable, getTypingTop } from '@voyage/db';
import { economyConfig, formatLongDate } from '@voyage/shared';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { DayResults } from '@/components/features/day-results';
import { TypingSession } from '@/components/features/typing-session';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { requireFeature } from '@/lib/features';
import { requireStudent } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('typing'))('prix') });
const TABS = ['day', 'season', 'rules'] as const;

export default async function PrixPage({ searchParams }: PageProps<'/typing/grand-prix'>) {
  const [user, query, t, locale] = [await requireStudent(), await searchParams, await getTranslations('typing'), await getLocale()];
  await requireFeature('typing');
  const { prix } = economyConfig;
  const tab = TABS.find((item) => item === query.tab) ?? 'day';
  const stage = await getPrixStage(db(), economyConfig);
  const [mine, day, season] = await Promise.all([
    db().prixResult.findUnique({ where: { stageId_userId: { stageId: stage.id, userId: user.id } } }),
    getTypingTop(db(), 'GRAND_PRIX', stage.day, 50),
    getPrixTable(db(), stage.seasonId),
  ]);
  const left = Math.max(0, prix.attemptsPerDay - (mine?.attempts ?? 0));
  return (
    <div className="max-w-4xl space-y-3">
      <Link href="/typing" className="text-accent inline-flex min-h-11 items-center gap-1 font-medium">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t('title')}
      </Link>
      <div>
        <h1 className="page-title">{t('prix')}</h1>
        <p className="text-muted">
          {t('prixStage', { year: stage.season.year, number: stage.number, total: prix.stages })}.{' '}
          {formatLongDate(new Date(`${stage.day}T12:00:00+05:00`), locale)}
        </p>
      </div>
      {left > 0 ? (
        <TypingSession request={{ mode: 'GRAND_PRIX' }} countdown start={t('prixStart')}>
          <p className="flex flex-wrap gap-x-5 font-semibold tabular-nums">
            <span>{t('attempts', { left, total: prix.attemptsPerDay })}</span>
            {mine && mine.bestWpm > 0 && <span>{t('myRecord', { wpm: mine.bestWpm })}</span>}
          </p>
          <p className="text-muted text-sm">{t('prixWarning')}</p>
        </TypingSession>
      ) : (
        <p className="card">{t('prixUsed', { wpm: mine?.bestWpm ?? 0 })}</p>
      )}
      <LinkTabs label={t('prix')} tabs={TABS.map((item) => ({ href: `/typing/grand-prix?tab=${item}`, label: t(`prixTab.${item}`), active: item === tab }))} />
      <section className="card space-y-3">
        {tab === 'day' && (day.length ? <DayResults rows={day} myId={user.id} you={t('you')} /> : <p className="text-muted">{t('noResults')}</p>)}
        {tab === 'season' &&
          (season.length === 0 ? (
            <p className="text-muted">{t('noSeason')}</p>
          ) : (
            <ol className="divide-border divide-y">
              {season.map((row) => (
                <li key={row.userId} className={`flex min-h-11 items-center gap-3 px-2 ${row.userId === user.id ? 'bg-surface-2 rounded-control' : ''}`}>
                  <span className="text-muted w-8 tabular-nums">{row.rank}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{row.userId === user.id ? t('you') : row.name}</span>
                  <span className="font-bold tabular-nums">{t('points', { count: row.points })}</span>
                </li>
              ))}
            </ol>
          ))}
        {tab === 'rules' && (
          <>
            <ul className="list-disc space-y-2 pl-5">
              {(['attempts', 'week', 'midnight', 'fair'] as const).map((key) => (
                <li key={key}>{t(`prixRules.${key}`, { attempts: prix.attemptsPerDay, total: prix.stages })}</li>
              ))}
            </ul>
            <h2 className="font-bold">{t('pointsTable')}</h2>
            <ol className="flex flex-wrap gap-2">
              {prix.pointsByRank.map((points, index) => (
                <li key={index} className="bg-surface-2 rounded-control px-3 py-2 tabular-nums">
                  {t('pointsOf', { place: index + 1, points })}
                </li>
              ))}
              <li className="bg-surface-2 rounded-control px-3 py-2">{t('others', { count: prix.pointsForFinish })}</li>
            </ol>
          </>
        )}
      </section>
    </div>
  );
}
