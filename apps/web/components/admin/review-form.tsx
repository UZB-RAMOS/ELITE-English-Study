'use client';
import type { Remark } from '@voyage/db';
import { RUBRIC, type RubricKey } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';
import type { POST } from '@/app/api/admin/reviews/route';
import { RemarkedText } from '@/components/practice/remarked-text';
import { Recorder, type Voice } from '@/components/practice/recorder';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { toast } from '@/lib/toast';
import { uploadFile } from '@/lib/upload';
import { useRequest } from '@/lib/use-request';

const MARKS = [1, 2, 3, 4, 5] as const;
type Kind = 'homework' | 'speaking' | 'writing';

/** Grade, four criteria, a comment, a voice answer and, for a text, notes on its parts. */
export function ReviewForm({ kind, id, text }: { kind: Kind; id: string; text: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [state, setState] = useState<'GRADED' | 'RETURNED'>('GRADED');
  const [rubric, setRubric] = useState<Partial<Record<RubricKey, number>>>({});
  const [voice, setVoice] = useState<Voice | null>(null);
  const [remarks, setRemarks] = useState<Remark[]>([]);
  const { pending, result, run } = useRequest<null>();
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const grade = String(data.get('grade') ?? '');
    const answer = await run(async () => {
      const reply = voice && (await uploadFile(voice.blob, 'audio'));
      if (reply && !reply.ok) return reply;
      return callRoute<typeof POST>('/api/admin/reviews', {
        kind,
        id,
        state,
        grade: grade === '' || state === 'RETURNED' ? null : Number(grade),
        comment: String(data.get('comment') ?? ''),
        rubric,
        remarks,
        replyKey: reply ? reply.data.key : null,
      });
    });
    if (!answer.ok) return;
    toast(t('admin.reviewSent'));
    router.refresh();
  };
  return (
    <form onSubmit={send} className="space-y-4">
      {kind === 'writing' && <Remarks text={text} remarks={remarks} onChange={setRemarks} />}
      {kind !== 'speaking' && (
        <fieldset className="flex flex-wrap gap-x-6">
          <legend className="sr-only">{t('admin.decision')}</legend>
          {(['GRADED', 'RETURNED'] as const).map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-2">
              <input type="radio" name={`state-${id}`} checked={state === value} onChange={() => setState(value)} className="accent-primary size-5" />
              {t(`admin.review.${value}`)}
            </label>
          ))}
        </fieldset>
      )}
      {state === 'GRADED' && (
        <>
          <label className="grid max-w-40 gap-1 text-sm font-medium">
            <span>{t('admin.grade')}</span>
            <input type="number" name="grade" min={0} max={100} required className="field text-lg font-bold" />
          </label>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">{t('rubric.title')}</legend>
            {RUBRIC.map((key) => (
              <div key={key} role="group" aria-label={t(`rubric.${key}`)} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span>{t(`rubric.${key}`)}</span>
                <span className="flex gap-1">
                  {MARKS.map((mark) => (
                    <button
                      key={mark}
                      type="button"
                      aria-pressed={rubric[key] === mark}
                      onClick={() => setRubric({ ...rubric, [key]: rubric[key] === mark ? undefined : mark })}
                      className="bg-surface-2 aria-pressed:bg-primary aria-pressed:text-primary-contrast rounded-control size-11 font-bold tabular-nums"
                    >
                      {mark}
                    </button>
                  ))}
                </span>
              </div>
            ))}
          </fieldset>
        </>
      )}
      <label className="grid gap-1 text-sm font-medium">
        <span>{t('admin.comment')}</span>
        <textarea name="comment" maxLength={1000} rows={3} required={state === 'RETURNED'} className="field py-2" />
      </label>
      <div className="space-y-1">
        <p className="text-sm font-medium">{t('admin.voiceReply')}</p>
        <Recorder maxSeconds={120} disabled={pending} onChange={setVoice} />
      </div>
      <FormError result={result} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t('admin.sendReview')}
      </button>
    </form>
  );
}

/** The teacher selects words in the text and writes a note about them. */
function Remarks({ text, remarks, onChange }: { text: string; remarks: Remark[]; onChange: (remarks: Remark[]) => void }) {
  const t = useTranslations('admin');
  const field = useRef<HTMLTextAreaElement>(null);
  const [part, setPart] = useState<[number, number] | null>(null);
  const [note, setNote] = useState('');
  const read = () => {
    const { selectionStart, selectionEnd } = field.current!;
    setPart(selectionEnd > selectionStart ? [selectionStart, selectionEnd] : null);
  };
  const add = () => {
    if (!part || !note.trim()) return;
    onChange([...remarks, { from: part[0], to: part[1], note: note.trim() }]);
    setNote('');
    setPart(null);
  };
  return (
    <div className="bg-surface-2 rounded-control space-y-3 p-3">
      <label className="grid gap-1 text-sm font-medium">
        <span>{t('remarkHint')}</span>
        <textarea ref={field} readOnly rows={5} value={text} onSelect={read} lang="en" className="field py-2" />
      </label>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 basis-52 gap-1 text-sm font-medium">
          <span className="truncate">{part ? t('remarkFor', { words: text.slice(...part) }) : t('remark')}</span>
          <input value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} className="field" />
        </label>
        <button type="button" className="btn btn-secondary" disabled={!part || !note.trim() || remarks.length >= 30} onClick={add}>
          {t('remarkAdd')}
        </button>
      </div>
      {remarks.length > 0 && (
        <>
          <RemarkedText text={text} remarks={remarks} />
          <button type="button" className="btn btn-secondary" onClick={() => onChange(remarks.slice(0, -1))}>
            {t('remarkUndo')}
          </button>
        </>
      )}
    </div>
  );
}
