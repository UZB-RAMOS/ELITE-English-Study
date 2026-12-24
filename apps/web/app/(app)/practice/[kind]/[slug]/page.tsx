import { DomainError, getPractice } from '@voyage/db';
import { CEFR_NAMES, economyConfig, pick, PRACTICE_KINDS, titleOf } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { AudioPlayer } from '@/components/practice/audio-player';
import { ListeningForm } from '@/components/practice/listening-form';
import { SpeakingTask, WritingTask } from '@/components/practice/tasks';
import { Markdown } from '@/components/ui/markdown';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { db } from '@/lib/db';
import { mediaUrl } from '@/lib/media';
import { requireStudent } from '@/lib/session';

type Props = PageProps<'/practice/[kind]/[slug]'>;
const load = cache(async (name: string, slug: string) => {
  const user = await requireStudent();
  const kind = PRACTICE_KINDS.find((item) => item.toLowerCase() === name);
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
  const [t, quiz, locale] = [await getTranslations('practice'), await getTranslations('quiz'), await getLocale()];
  const sound = mediaUrl(task.audioKey);
  return (
    <div className="max-w-3xl space-y-3">
      <div>
        <Link href="/practice" className="text-accent inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline">
          {t('back')}
        </Link>
        <h1 className="page-title">{titleOf(task, locale)}</h1>
        <p className="text-muted">
          {t(`kind.${kind}`)}, {CEFR_NAMES[task.level]}
        </p>
      </div>
      <section className="card space-y-3">
        {kind === 'SPEAKING' && <SpeakingTask userId={user.id} slug={slug} task={task} />}
        {kind === 'WRITING' && <WritingTask userId={user.id} slug={slug} task={task} />}
        {kind === 'LISTENING' && (
          <>
            <Markdown text={pick(task, 'body', locale)} />
            {sound && <AudioPlayer src={sound} transcript={task.transcript} />}
            {task.best !== null && <p className="text-success font-semibold">{quiz('best', { percent: task.best })}</p>}
            <ListeningForm slug={slug} questions={task.questions} />
          </>
        )}
      </section>
    </div>
  );
}
