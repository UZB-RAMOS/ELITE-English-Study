import { getLesson, retryAt } from '@voyage/db';
import { economyConfig, ELEMENT_TYPES, formatLongDate, pick, titleOf, type ElementKind } from '@voyage/shared';
import { Lock } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { ActionButton } from '@/components/features/action-button';
import { QuizRunner } from '@/components/lesson/quiz-runner';
import { ReviewView } from '@/components/lesson/review';
import { LessonTabs, type LessonTab } from '@/components/lesson/tabs';
import { UploadForm } from '@/components/lesson/upload-form';
import { AudioPlayer } from '@/components/practice/audio-player';
import { SpeakingTask, WritingTask } from '@/components/practice/tasks';
import { Markdown } from '@/components/ui/markdown';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { db } from '@/lib/db';
import { mediaUrl } from '@/lib/media';
import { requireStudent } from '@/lib/session';
import { fileUrl } from '@/lib/storage';
import { getStudentCourses } from '@/lib/student';

type Props = PageProps<'/lessons/[lessonId]'>;
/** A lesson opens only for a student of its course. */
const load = cache(async (lessonId: string) => {
  const user = await requireStudent();
  for (const item of await getStudentCourses(user.id)) {
    const lessons = item.progress.modules.flatMap((module) => module.lessons.map((lesson) => ({ ...lesson, module })));
    const at = lessons.findIndex((entry) => entry.id === lessonId);
    const lesson = lessons[at];
    if (lesson) return { user, ...item, lesson, next: lessons[at + 1], blocker: lessons.find((entry) => entry.id === lesson.blockedBy) };
  }
  return null;
});
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const found = await load((await params).lessonId);
  return found ? { title: titleOf(found.lesson, await getLocale()) } : {};
};

export default async function LessonPage({ params, searchParams }: Props) {
  const [{ lessonId }, { tab }] = await Promise.all([params, searchParams]);
  const found = await load(lessonId);
  if (!found) return <NotFoundTile />;
  const { user, course, lesson, next, blocker } = found;
  const [t, quizText, uploadText, work, locale] = await Promise.all([
    getTranslations('lesson'),
    getTranslations('quiz'),
    getTranslations('upload'),
    getTranslations('work'),
    getLocale(),
  ]);
  const head = (
    <div className="space-y-1">
      <p className="text-muted text-sm">
        <Link href={`/courses/${course.slug}`} className="text-accent inline-flex min-h-11 items-center underline-offset-4 hover:underline">
          {titleOf(course, locale)}
        </Link>
        {' / '}
        {titleOf(lesson.module, locale)}
      </p>
      <h1 className="page-title">{titleOf(lesson, locale)}</h1>
    </div>
  );
  if (blocker)
    return (
      <div className="max-w-3xl space-y-3">
        {head}
        <section className="card space-y-4">
          <Lock className="text-muted size-10" aria-hidden="true" />
          <h2 className="text-xl font-bold">{t('locked')}</h2>
          <p className="max-w-prose">{t('lockedText', { lesson: titleOf(blocker, locale), percent: economyConfig.lesson.passPercent })}</p>
          <Link href={`/lessons/${blocker.id}`} className="btn btn-primary">
            {t('goPrevious')}
          </Link>
        </section>
      </div>
    );
  const details = await getLesson(db(), lessonId, user.id);
  const viewed = lesson.elements ? Math.round((lesson.viewed / lesson.elements) * 100) : 100;
  const quizOpen = viewed >= economyConfig.lesson.quizOpensAt;
  const retry = details.quiz && quizOpen ? await retryAt(db(), user.id, details.quiz.id, economyConfig) : null;
  const pass = details.quiz?.passPercent ?? economyConfig.lesson.passPercent;

  const study = (kind: 'THEORY' | 'MATERIALS' | 'AUDIO'): LessonTab[] => {
    const steps = details.elements.filter((element) => element.type === kind);
    if (!steps.length) return [];
    return [
      {
        kind,
        unseen: steps.filter((step) => !step.views.length).map((step) => step.id),
        body: (
          <div className="space-y-8">
            {steps.map((step) => {
              const [text, sound] = [pick(step, 'body', locale), mediaUrl(step.audioKey)];
              return (
                <article key={step.id} className="max-w-prose space-y-4">
                  {(steps.length > 1 || kind === 'AUDIO') && <h2 className="text-xl font-bold">{titleOf(step, locale)}</h2>}
                  {sound && <AudioPlayer src={sound} transcript={step.transcript} />}
                  {text && <Markdown text={text} />}
                </article>
              );
            })}
          </div>
        ),
      },
    ];
  };
  const quiz = (): LessonTab[] => {
    if (!details.quiz) return [];
    return [
      {
        kind: 'QUIZ',
        unseen: [],
        body: quizOpen ? (
          <QuizRunner
            lessonId={lessonId}
            questions={details.quiz.questions}
            pass={pass}
            best={lesson.percent}
            seconds={details.quiz.secondsLimit}
            retry={retry && { until: retry.getTime(), minutes: Math.max(1, Math.ceil((retry.getTime() - new Date().getTime()) / 60_000)) }}
          />
        ) : (
          <div className="space-y-3">
            <Lock className="text-muted size-10" aria-hidden="true" />
            <h2 className="text-xl font-bold">{quizText('locked')}</h2>
            <p>{quizText('lockedText', { need: economyConfig.lesson.quizOpensAt, percent: viewed })}</p>
          </div>
        ),
      },
    ];
  };
  const tasks = (kind: 'SPEAKING' | 'WRITING'): LessonTab[] => {
    const rows = details.practice.filter((row) => row.kind === kind);
    const Task = kind === 'SPEAKING' ? SpeakingTask : WritingTask;
    return rows.length
      ? [
          {
            kind,
            unseen: [],
            body: (
              <div className="space-y-8">
                {rows.map((row) => (
                  <Task key={row.slug} userId={user.id} slug={row.slug} />
                ))}
              </div>
            ),
          },
        ]
      : [];
  };
  const homework = (kind: 'PROJECT' | 'UPLOAD'): LessonTab[] => {
    const rows = details.assignments.filter((row) => row.type === kind);
    if (!rows.length) return [];
    return [
      {
        kind,
        unseen: [],
        body: (
          <div className="space-y-8">
            {rows.map((row) => {
              const sent = row.submissions[0];
              const late = row.dueAt !== null && row.dueAt < new Date();
              return (
                <article key={row.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-bold">{titleOf(row, locale)}</h2>
                    <span className="bg-surface-2 rounded-control px-3 py-1 text-sm font-semibold">
                      {work(`state.${sent?.state ?? (late ? 'LATE' : 'TODO')}`)}
                    </span>
                  </div>
                  <Markdown text={pick(row, 'body', locale)} />
                  {row.dueAt && (
                    <p className={late && !sent ? 'text-danger font-medium' : 'text-muted'}>{uploadText('due', { date: formatLongDate(row.dueAt, locale) })}</p>
                  )}
                  {sent?.fileKey && (
                    <a
                      href={fileUrl(sent.fileKey)}
                      target="_blank"
                      rel="noopener"
                      className="text-accent inline-flex min-h-11 items-center font-medium break-all underline"
                    >
                      {sent.fileName ?? uploadText('open')}
                    </a>
                  )}
                  {sent && sent.state !== 'SUBMITTED' && (
                    <ReviewView grade={sent.grade} comment={sent.comment} rubric={sent.rubric} reply={mediaUrl(sent.audioKey)} />
                  )}
                  {sent?.state !== 'GRADED' && (
                    <UploadForm assignmentId={row.id} text={sent?.text ?? ''} link={sent?.link ?? ''} sent={Boolean(sent)} limits={economyConfig.uploads} />
                  )}
                </article>
              );
            })}
          </div>
        ),
      },
    ];
  };
  const tabs: LessonTab[] = [
    ...study('THEORY'),
    ...study('MATERIALS'),
    ...study('AUDIO'),
    ...quiz(),
    ...tasks('SPEAKING'),
    ...tasks('WRITING'),
    ...homework('PROJECT'),
    ...homework('UPLOAD'),
  ];
  const asked = ELEMENT_TYPES.find((kind): kind is ElementKind => kind.toLowerCase() === tab && tabs.some((row) => row.kind === kind));
  return (
    <div className="max-w-3xl space-y-3">
      {head}
      {details.sample && <p className="text-muted text-sm">{t('sample')}</p>}
      <div className="card">{tabs.length ? <LessonTabs initial={asked ?? tabs[0]!.kind} tabs={tabs} /> : <p className="text-muted">{t('empty')}</p>}</div>
      <div className="flex flex-wrap items-center gap-3">
        {lesson.state === 'DONE' && <p className="text-success font-semibold">{t('done')}</p>}
        {!details.quiz && lesson.state !== 'DONE' && (
          <div className="space-y-2">
            <p className="text-muted">{t('finishText')}</p>
            <ActionButton label={t('finish')} path={`/api/lessons/${lessonId}/finish`} className="btn btn-primary" disabled={viewed < 100} done={t('done')} />
          </div>
        )}
        {next && next.state !== 'LOCKED' && lesson.state === 'DONE' && (
          <Link href={`/lessons/${next.id}`} className="btn btn-sun ml-auto">
            {t('next')}
          </Link>
        )}
      </div>
    </div>
  );
}
