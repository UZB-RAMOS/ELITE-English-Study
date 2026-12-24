import { RUBRIC, type RubricKey } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { AudioPlayer } from '@/components/practice/audio-player';

interface Props {
  grade: number | null;
  comment: string;
  rubric: unknown;
  /** A signed address. */
  reply: string | null;
}
/** What the teacher answered: the grade, the criteria, the comment and the voice. */
export async function ReviewView({ grade, comment, rubric, reply }: Props) {
  const [t, names] = [await getTranslations('upload'), await getTranslations('rubric')];
  const marks = (rubric ?? {}) as Partial<Record<RubricKey, number>>;
  const given = RUBRIC.filter((key) => marks[key] !== undefined);
  if (grade === null && !comment && !reply && !given.length) return null;
  return (
    <div className="bg-surface-2 rounded-control space-y-3 p-4">
      {grade !== null && <p className="text-2xl font-bold">{t('grade', { grade })}</p>}
      {given.length > 0 && (
        <dl className="flex flex-wrap gap-x-6 gap-y-1" aria-label={names('title')}>
          {given.map((key) => (
            <div key={key} className="flex gap-2">
              <dt className="text-muted">{names(key)}</dt>
              <dd className="font-bold tabular-nums">{marks[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {comment && (
        <div>
          <p className="text-sm font-semibold">{t('comment')}</p>
          <p className="break-words whitespace-pre-line">{comment}</p>
        </div>
      )}
      {reply && (
        <div className="space-y-1">
          <p className="text-sm font-semibold">{t('reply')}</p>
          <AudioPlayer src={reply} />
        </div>
      )}
    </div>
  );
}
