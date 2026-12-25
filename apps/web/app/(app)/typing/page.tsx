import { getBestWpm, getCourseDone, getGhost, getMyRank, getPrixStage, getTypingTop } from '@voyage/db';
import { dayKey, economyConfig, formatTime, typingTier } from '@voyage/shared';
import { Gauge, Lock, Timer } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { DayResults } from '@/components/features/day-results';
import { CourseMode, DictationMode, PhrasesMode, RaceMode, WordsMode } from '@/components/features/typing-modes';
import { TypingSession } from '@/components/features/typing-session';
import { Duo } from '@/components/ui/duo';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { requireFeature } from '@/lib/features';
import type { StoryKey } from '@/lib/message-keys';
import { getSnapshot } from '@/lib/rating';
import { posterOf } from '@/lib/steps';
import { requireStudent } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('typing'))('title') });
const TABS = ['stories', 'words', 'phrases', 'dictation', 'course', 'race'] as const;

export default async function TypingPage({ searchParams }: PageProps<'/typing'>) {
  const [user, query, t] = [await requireStudent(), await searchParams, await getTranslations('typing')];
  await requireFeature('typing');
  const { typing, prix } = economyConfig;
  const tab = TABS.find((item) => item === query.tab) ?? 'stories';
  const story = typing.stories.find((item) => item.key === query.story);
  const top = getSnapshot('TYPING', {});
  const [best, rank, today, stage, leaders, done, ghost] = await Promise.all([
    getBestWpm(db(), user.id),
    getMyRank(db(), 'TYPING', {}, user.id),
    getTypingTop(db(), null, dayKey(new Date()), 5),
    getPrixStage(db(), economyConfig),
    top.rows,
    tab === 'course' ? getCourseDone(db(), user.id, economyConfig) : new Set<string>(),
    tab === 'race' ? getGhost(db(), user.id) : null,
  ]);
  const ridden = await db().prixResult.findUnique({ where: { stageId_userId: { stageId: stage.id, userId: user.id } } });
  const step = typing.tierStepWpm;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="page-title">{t('title')}</h1>
        <p className="flex flex-wrap gap-x-5 font-medium tabular-nums">
          <span>{t('myRecord', { wpm: best })}</span>
          <span className="text-muted">{rank ? t('myRank', { rank: rank.rank }) : t('noRank')}</span>
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-3">
          <LinkTabs label={t('modes')} tabs={TABS.map((item) => ({ href: `/typing?tab=${item}`, label: t(`tab.${item}`), active: item === tab }))} />
          {tab === 'words' && <WordsMode />}
          {tab === 'phrases' && <PhrasesMode />}
          {tab === 'dictation' && <DictationMode />}
          {tab === 'course' && <CourseMode done={[...done]} accuracy={typing.courseAccuracy} wpm={typing.courseMinWpm} />}
          {tab === 'race' && <RaceMode url={env().REALTIME_URL} me={user.id} bots={typing.ghostBots} ghostWpm={ghost?.wpm ?? null} />}
          {tab === 'stories' && (
            <>
              {story && best < story.wpm && <p className="card text-warning">{t('storyLocked', { wpm: story.wpm })}</p>}
              {story && best >= story.wpm && (
                <TypingSession key={story.key} request={{ mode: 'STORY', key: story.key }} enterStarts start={t('start')}>
                  <h2 className="text-lg font-bold">{t(`story.${story.key as StoryKey}.name`)}</h2>
                  <p className="text-muted">{t(`story.${story.key as StoryKey}.text`)}</p>
                </TypingSession>
              )}
              <section className="space-y-3">
                <p className="text-muted">{t('storiesHint')}</p>
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                  {typing.stories.map(({ key, wpm }, index) => {
                    const open = best >= wpm;
                    const name = key as StoryKey;
                    const body = (
                      <>
                        <span aria-hidden="true" className={`font-display text-6xl leading-none font-bold tracking-[-0.055em] ${open ? '' : 'text-muted'}`}>
                          {index + 1}
                        </span>
                        <span>
                          <span className="block text-lg font-bold">{t(`story.${name}.name`)}</span>
                          <span className="text-muted block text-sm">{t(`story.${name}.text`)}</span>
                          {!open && (
                            <span className="text-warning mt-1 flex items-center gap-1 text-sm font-semibold">
                              <Lock className="size-4" aria-hidden="true" />
                              {t('needWpm', { wpm })}
                            </span>
                          )}
                        </span>
                      </>
                    );
                    const card = `tile flex h-full min-h-44 flex-col justify-between gap-4 ${open ? posterOf((index % 10) + 1) : ''}`;
                    return (
                      <li key={key}>
                        {open ? (
                          <Link
                            href={`/typing?story=${key}`}
                            aria-current={story?.key === key ? 'true' : undefined}
                            className={`${card} underline-offset-4 hover:underline aria-[current=true]:ring-3 aria-[current=true]:ring-(--text)`}
                          >
                            {body}
                          </Link>
                        ) : (
                          <div className={card}>{body}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          )}
        </div>
        <aside className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:max-lg:grid-cols-2">
          <section className="tile poster-ink space-y-3">
            <h2 className="flex items-center gap-2 text-2xl font-bold">
              <Duo icon={Timer} className="size-7" />
              {t('prix')}
            </h2>
            <p>{t('prixStage', { year: stage.season.year, number: stage.number, total: prix.stages })}</p>
            <p className="tabular-nums">{t('attempts', { left: Math.max(0, prix.attemptsPerDay - (ridden?.attempts ?? 0)), total: prix.attemptsPerDay })}</p>
            <Link href="/typing/grand-prix" className="btn btn-poster w-full">
              {t('prixOpen')}
            </Link>
          </section>
          <section className="card space-y-2">
            <h2 className="flex items-center gap-2 font-bold">
              <Duo icon={Gauge} className="size-6" />
              {t('tier', { tier: typingTier(best, economyConfig) })}
            </h2>
            <p className="text-sm tabular-nums">{t('tierNext', { wpm: typingTier(best, economyConfig) * step })}</p>
            <div className="bg-surface-2 h-2 overflow-hidden rounded-full" aria-hidden="true">
              <div className="bg-primary h-full" style={{ width: `${((best % step) / step) * 100}%` }} />
            </div>
          </section>
          <section className="card space-y-2">
            <h2 className="font-bold">{t('top')}</h2>
            {leaders.length === 0 ? (
              <p className="text-muted text-sm">{t('noResults')}</p>
            ) : (
              <DayResults rows={leaders.slice(0, 10).map((row) => ({ ...row, wpm: row.score }))} myId={user.id} you={t('you')} />
            )}
            <p className="text-muted text-sm">{t('updated', { time: formatTime(new Date(top.at)), minutes: typing.topRefreshMinutes })}</p>
          </section>
          <section className="card space-y-2">
            <h2 className="font-bold">{t('today')}</h2>
            {today.length === 0 ? <p className="text-muted text-sm">{t('noResults')}</p> : <DayResults rows={today} myId={user.id} you={t('you')} />}
          </section>
        </aside>
      </div>
    </div>
  );
}
