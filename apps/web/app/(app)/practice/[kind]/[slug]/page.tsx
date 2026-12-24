import { DomainError, getPractice, listPractice } from '@voyage/db';
import { CEFR_NAMES, economyConfig, isQuizSection, pick, titleOf } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { AudioPlayer } from '@/components/practice/audio-player';
import { QuizForm } from '@/components/practice/quiz-form';
import { SpeakingTask, WritingTask } from '@/components/practice/tasks';
import { Markdown } from '@/components/ui/markdown';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { db } from '@/lib/db';
import { mediaUrl } from '@/lib/media';
import { sectionNumber, sectionOf, sectionPath } from '@/lib/sections';
import { requireStudent } from '@/lib/session';
import { posterOf } from '@/lib/steps';

type Props = PageProps<'/practice/[kind]/[slug]'>;
const load = cache(async (name: string, slug: string) => {
  const user = await requireStudent();
  const kind = sectionOf(name);
  if (!kind) return null;
  const task = await getPractice(db(), user.id, kind, slug, economyConfig).catch((error: unknown) => {
    if (error instanceof DomainError) return null;
    throw error;
  });
  return task && { user, kind, task };
});
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { kind, slug } = await params;
  const found = await load(kind, slug);
  return found ? { title: titleOf(found.task, await getLocale()) } : {};
};

export default async function PracticeTaskPage({ params }: Props) {
  const { kind: name, slug } = await params;
  const found = await load(name, slug);
  if (!found) return <NotFoundTile />;
  const { user, kind, task } = found;
  const [t, quiz, names, locale, rows] = await Promise.all([
    getTranslations('practice'),
    getTranslations('quiz'),
    getTranslations('steps'),
    getLocale(),
    listPractice(db(), user.id, kind, economyConfig),
  ]);
  const { passPercent, rewards } = economyConfig.practice;
  const done = (task.best ?? -1) >= passPercent || task.recordings.length > 0 || task.writing !== null;
  // The next one stays in the same section. A task of a lesson is not in the list, so it has none.
  const place = rows.findIndex((row) => row.slug === slug);
  const next = place < 0 ? undefined : [...rows.slice(place + 1), ...rows.slice(0, place)].find((row) => !row.done);
  const section = names(`${sectionNumber(kind)}`);
  const sound = mediaUrl(task.audioKey);
  return (
    <div className="max-w-3xl space-y-3">
      <div>
        <Link href={sectionPath(kind)} className="text-accent inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline">
          {t('back', { section })}
        </Link>
        <h1 className="page-title">{titleOf(task, locale)}</h1>
        <p className="text-lg">
          {CEFR_NAMES[task.level]}. {done ? t('rewarded') : t('forTask', { coins: rewards[kind].coin })}
        </p>
      </div>
      <section className="card space-y-5">
        {kind === 'SPEAKING' && <SpeakingTask userId={user.id} slug={slug} task={task} />}
        {kind === 'WRITING' && <WritingTask userId={user.id} slug={slug} task={task} />}
        {isQuizSection(kind) && (
          <>
            <Markdown text={pick(task, 'body', locale)} />
            {sound ? (
              <AudioPlayer src={sound} transcript={task.transcript} />
            ) : (
              task.transcript && (
                <p lang="en" className="border-primary max-w-prose border-l-4 pl-4 text-lg leading-relaxed whitespace-pre-line sm:pl-6 sm:text-xl">
                  {task.transcript}
                </p>
              )
            )}
            {task.best !== null && <p className="text-success font-semibold">{quiz('best', { percent: task.best })}</p>}
            <QuizForm key={slug} kind={kind} slug={slug} questions={task.questions} passPercent={passPercent} />
          </>
        )}
      </section>
      {done && place >= 0 && (
        <section className={`tile ${posterOf(sectionNumber(kind))} flex flex-wrap items-center justify-between gap-x-8 gap-y-4`}>
          <p className="min-w-0 flex-1 basis-56 text-2xl font-bold text-balance">{next ? titleOf(next, locale) : t('sectionDone', { section })}</p>
          <Link href={next ? `${sectionPath(kind)}/${next.slug}` : '/practice'} className="btn btn-poster min-h-14 px-7 text-lg max-sm:w-full">
            {next ? t('next') : t('all')}
          </Link>
        </section>
      )}
    </div>
  );
}
