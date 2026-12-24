import { getPractice, type Remark } from '@voyage/db';
import { economyConfig, formatShortDate, pick } from '@voyage/shared';
import { getLocale, getTranslations } from 'next-intl/server';
import { ReviewView } from '@/components/lesson/review';
import { Markdown } from '@/components/ui/markdown';
import { assistantProvider } from '@/lib/assistant';
import { db } from '@/lib/db';
import { features } from '@/lib/features';
import { mediaUrl } from '@/lib/media';
import { fileUrl } from '@/lib/storage';
import { AudioPlayer } from './audio-player';
import { HintButton } from './hint-button';
import { SpeakingForm } from './speaking-form';
import { RemarkedText } from './remarked-text';
import { WritingForm } from './writing-form';

/** The rules reach the forms as plain numbers: the file with the rules checks itself with a library that is too heavy for a page. */
const { maxSeconds, keepDays } = economyConfig.recordings;
type Task = Awaited<ReturnType<typeof getPractice>>;
const load = (userId: string, kind: 'SPEAKING' | 'WRITING', slug: string) => getPractice(db(), userId, kind, slug, economyConfig);

/** One speaking task: used by the practice hub and by the lesson page. */
export async function SpeakingTask({ userId, slug, task: given }: { userId: string; slug: string; task?: Task }) {
  const [t, common, errors, locale, flags, task] = [
    await getTranslations('practice'),
    await getTranslations('common'),
    await getTranslations('errors'),
    await getLocale(),
    await features(),
    given ?? (await load(userId, 'SPEAKING', slug)),
  ];
  return (
    <div className="space-y-5">
      <Markdown text={pick(task, 'body', locale)} />
      {flags.speaking ? (
        <SpeakingForm slug={slug} seconds={Math.min(task.seconds, maxSeconds)} keepDays={keepDays} />
      ) : (
        <p className="text-warning font-medium">{errors('FEATURE_OFF')}</p>
      )}
      {task.recordings.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-bold">{t('myVoices')}</h3>
          <ul className="space-y-4">
            {task.recordings.map((row) => (
              <li key={row.id} className="border-border space-y-2 border-t pt-3">
                <p className="text-muted text-sm">{formatShortDate(row.createdAt)}</p>
                {row.fileKey ? <AudioPlayer src={fileUrl(row.fileKey)} /> : <p className="text-muted text-sm">{t('voiceGone')}</p>}
                {row.teacherScore === null && row.autoScore !== null && (
                  <div>
                    <p className="font-semibold">
                      {t('autoScore', { score: row.autoScore })}{' '}
                      {row.demo && <span className="bg-warning text-bg rounded-control px-2 py-0.5 text-sm">{common('demo')}</span>}
                    </p>
                    {row.demo && <p className="text-muted text-sm">{t('demoScore')}</p>}
                  </div>
                )}
                {row.reviewedAt ? (
                  <ReviewView grade={row.teacherScore} comment={row.comment} rubric={row.rubric} reply={mediaUrl(row.replyKey)} />
                ) : (
                  <p className="text-muted text-sm">{t('waiting')}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export async function WritingTask({ userId, slug, task: given }: { userId: string; slug: string; task?: Task }) {
  const [t, common, work, locale, task] = [
    await getTranslations('practice'),
    await getTranslations('common'),
    await getTranslations('work'),
    await getLocale(),
    given ?? (await load(userId, 'WRITING', slug)),
  ];
  const { writing } = task;
  return (
    <div className="space-y-5">
      <Markdown text={pick(task, 'body', locale)} />
      {writing && (
        <section className="space-y-3">
          <p className="font-semibold">{work(`state.${writing.state}`)}</p>
          {writing.state !== 'SUBMITTED' && (
            <>
              <h3 className="text-lg font-bold">{t('remarks')}</h3>
              <RemarkedText text={writing.text} remarks={writing.remarks as unknown as Remark[]} />
              <ReviewView grade={writing.grade} comment={writing.comment} rubric={writing.rubric} reply={mediaUrl(writing.replyKey)} />
            </>
          )}
          {writing.hint ? (
            <div className="border-accent rounded-control space-y-1 border-2 p-4">
              <p className="font-semibold">
                {t('hintTitle')} {writing.hintDemo && <span className="bg-warning text-bg rounded-control px-2 py-0.5 text-sm">{common('demo')}</span>}
              </p>
              <Markdown text={writing.hint} />
              <p className="text-muted text-sm">{t('hintText')}</p>
            </div>
          ) : (
            assistantProvider() && writing.state !== 'GRADED' && <HintButton id={writing.id} />
          )}
        </section>
      )}
      {writing?.state !== 'GRADED' && <WritingForm slug={slug} min={task.minWords} max={task.maxWords} text={writing?.text ?? ''} />}
    </div>
  );
}
