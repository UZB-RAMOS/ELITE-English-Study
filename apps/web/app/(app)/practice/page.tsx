import { getWordStats, listPractice } from '@voyage/db';
import { CEFR_NAMES, economyConfig, PRACTICE_KINDS, titleOf } from '@voyage/shared';
import { Check, Headphones, Layers, Mic, PenLine } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { requireStudent } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('practice'))('title') });
const ICONS = { LISTENING: Headphones, SPEAKING: Mic, WRITING: PenLine };
const POSTERS = { LISTENING: 'poster-bronze', SPEAKING: 'poster-gold', WRITING: 'poster-umber' };

export default async function PracticePage() {
  const user = await requireStudent();
  const [t, home, locale, stats, ...lists] = await Promise.all([
    getTranslations('practice'),
    getTranslations('home'),
    getLocale(),
    getWordStats(db(), user.id, economyConfig),
    ...PRACTICE_KINDS.map((kind) => listPractice(db(), user.id, kind)),
  ]);
  return (
    <div className="space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <section className="tile poster-cream flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="min-w-0 flex-1 basis-72 space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Layers className="size-6" aria-hidden="true" />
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-3">
        {PRACTICE_KINDS.map((kind, index) => {
          const Icon = ICONS[kind];
          const rows = lists[index]!;
          return (
            <section key={kind} className={`tile ${POSTERS[kind]} h-full space-y-3`}>
              <h2 className="flex items-center gap-3 text-3xl font-bold">
                <Icon className="size-8" aria-hidden="true" />
                {t(`kind.${kind}`)}
              </h2>
              <p>{t(`kindText.${kind}`)}</p>
              {rows.length === 0 && <p>{t('empty')}</p>}
              <ul className="divide-border divide-y">
                {rows.map((row) => (
                  <li key={row.slug}>
                    <Link
                      href={`/practice/${kind.toLowerCase()}/${row.slug}`}
                      className="hover:bg-surface-2 rounded-control flex min-h-14 items-center gap-3 px-2 py-2"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{titleOf(row, locale)}</span>
                        <span className="text-muted text-sm">{CEFR_NAMES[row.level]}</span>
                      </span>
                      {row.done && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums">
                          <Check className="size-4" aria-hidden="true" />
                          {row.result === null ? t('doneMark') : t('result', { percent: row.result })}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
