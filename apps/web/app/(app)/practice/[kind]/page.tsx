import { getWordStats, listPractice, nearestTask, type PracticeRow } from '@voyage/db';
import { CEFR_NAMES, economyConfig, titleOf } from '@voyage/shared';
import { Check, GalleryVerticalEnd } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ModelView } from '@/components/three/model';
import { Duo } from '@/components/ui/duo';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { db } from '@/lib/db';
import { sectionNumber, sectionOf, sectionPath } from '@/lib/sections';
import { requireStudent } from '@/lib/session';
import { posterOf, stepPicture } from '@/lib/steps';

type Props = PageProps<'/practice/[kind]'>;
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const kind = sectionOf((await params).kind);
  return kind ? { title: (await getTranslations('steps'))(`${sectionNumber(kind)}`) } : {};
};

/** The daily cards belong to the section of words. */
async function Cards({ userId }: { userId: string }) {
  const [t, home, stats] = await Promise.all([getTranslations('practice'), getTranslations('home'), getWordStats(db(), userId, economyConfig)]);
  return (
    <section className="tile poster-cream flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
      <div className="min-w-0 flex-1 basis-72 space-y-3">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <Duo icon={GalleryVerticalEnd} className="size-6" />
          {t('cards')}
        </h2>
        <p className="display-2">{stats.finished ? home('wordsDone') : home('wordsLeft', { count: stats.left })}</p>
        <p>
          {t('cardsText')} {home('wordsLearned', { learned: stats.learned })}.
        </p>
      </div>
      {!stats.finished && stats.left > 0 && (
        <Link href="/practice/flashcards" className="btn btn-poster min-h-14 px-7 text-lg">
          {home('wordsStart')}
        </Link>
      )}
    </section>
  );
}

/** One section and nothing else: listening holds listening tasks only, speaking holds speaking tasks only. */
export default async function SectionPage({ params }: Props) {
  const [user, { kind: name }] = [await requireStudent(), await params];
  const kind = sectionOf(name);
  if (!kind) return <NotFoundTile />;
  const [t, names, landing, locale, rows] = await Promise.all([
    getTranslations('practice'),
    getTranslations('steps'),
    getTranslations('landing'),
    getLocale(),
    listPractice(db(), user.id, kind, economyConfig),
  ]);
  const number = sectionNumber(kind);
  const title = names(`${number}`);
  const done = rows.filter((row) => row.done).length;
  const next = nearestTask(rows, user.cefr);
  const path = sectionPath(kind);
  const { coin, xp } = economyConfig.practice.rewards[kind];
  const size = (row: PracticeRow) => {
    if (kind === 'SPEAKING') return t('seconds', { count: row.seconds });
    if (kind === 'WRITING') return t('length', { min: row.minWords, max: row.maxWords });
    return t('questions', { count: row.questions });
  };
  return (
    <div className="space-y-3">
      <Link href="/practice" className="text-accent inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline">
        {t('all')}
      </Link>
      <section className={`tile ${posterOf(number)} flex min-h-80 flex-col justify-between gap-6 lg:p-9`}>
        <div className="max-w-md space-y-3 sm:max-w-[52%]">
          <h1 className="display-2 break-words">{title}</h1>
          <p className="text-lg">{t(`kindText.${kind}`)}</p>
        </div>
        <ModelView
          scene="lesson"
          index={number}
          label={landing('model', { name: title })}
          picture={stepPicture(number)}
          first
          className="relative -mx-5 h-56 sm:absolute! sm:inset-y-0 sm:right-0 sm:-z-10 sm:mx-0 sm:h-auto sm:w-1/2"
        />
        <div className="space-y-4 sm:max-w-[52%]">
          <p className="text-lg font-semibold tabular-nums">
            {t('count', { done, total: rows.length })} {t('doneHere')}
          </p>
          {next && (
            <Link href={`${path}/${next.slug}`} className="btn btn-poster min-h-14 px-7 text-lg max-sm:w-full">
              {t('start')}
            </Link>
          )}
        </div>
      </section>
      {kind === 'WORDS' && <Cards userId={user.id} />}
      {rows.length === 0 && <p className="tile">{t('empty')}</p>}
      <ul aria-label={title} className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => (
          <li key={row.slug}>
            <Link href={`${path}/${row.slug}`} className="tile hover:bg-surface-2 flex h-full min-h-36 flex-col justify-between gap-5">
              <span className="flex items-start justify-between gap-4">
                <span className="min-w-0 text-xl font-bold text-balance break-words">{titleOf(row, locale)}</span>
                <span className="text-accent shrink-0 text-xl font-bold">{CEFR_NAMES[row.level]}</span>
              </span>
              <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className="text-muted text-sm">{size(row)}</span>
                {row.done ? (
                  <span className="text-success inline-flex items-center gap-1.5 font-semibold tabular-nums">
                    <Check className="size-5" aria-hidden="true" />
                    {row.result === null ? t('doneMark') : t('doneWith', { percent: row.result })}
                  </span>
                ) : (
                  <span className="font-semibold tabular-nums">{t('reward', { coins: coin, xp })}</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
