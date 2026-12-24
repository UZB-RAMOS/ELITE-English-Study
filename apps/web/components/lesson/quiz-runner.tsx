'use client';
import type { Answers, QuestionKind } from '@voyage/shared';
import { pick } from '@voyage/shared';
import { Check, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { POST } from '@/app/api/lessons/[lessonId]/quiz/route';
import { Countdown } from '@/components/ui/countdown';
import { FormError } from '@/components/ui/form-error';
import { callRoute, type ApiResult } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';
import { WordOrder } from './word-order';

export interface PublicQuestion {
  id: string;
  type: QuestionKind;
  prompt: string;
  options: string[];
}
interface Props {
  lessonId: string;
  questions: PublicQuestion[];
  pass: number;
  best: number | null;
  seconds: number | null;
  retry: { until: number; minutes: number } | null;
}
type Review = Extract<ApiResult<Awaited<ReturnType<typeof send>> extends ApiResult<infer Data> ? Data : never>, { ok: true }>['data'];
const send = (lessonId: string, answers: Answers) => callRoute<typeof POST>(`/api/lessons/${lessonId}/quiz`, { answers });
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Answers are kept in this browser until the quiz is handed in, so a reload loses nothing. */
export function QuizRunner({ lessonId, questions, pass, best, seconds, retry }: Props) {
  const t = useTranslations('quiz');
  const locale = useLocale();
  const router = useRouter();
  const storageKey = `quiz:${lessonId}`;
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState(seconds ?? 0);
  const { pending, result, run, clear } = useRequest<Review>();
  const title = useRef<HTMLHeadingElement>(null);

  const submit = useCallback(
    async (given: Answers) => {
      const answer = await run(() => send(lessonId, given));
      if (!answer.ok) return;
      sessionStorage.removeItem(storageKey);
      router.refresh();
      title.current?.focus();
    },
    [lessonId, router, run, storageKey],
  );
  const latest = useRef({ answers, submit });
  useEffect(() => {
    latest.current = { answers, submit };
  });
  useEffect(() => {
    if (!started || !seconds || result?.ok) return;
    const end = Date.now() + seconds * 1000;
    const timer = setInterval(() => {
      const rest = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(rest);
      if (rest > 0) return;
      clearInterval(timer);
      void latest.current.submit(latest.current.answers);
    }, 250);
    return () => clearInterval(timer);
  }, [started, seconds, result?.ok]);

  const start = () => {
    const saved = sessionStorage.getItem(storageKey);
    if (saved) setAnswers(JSON.parse(saved) as Answers);
    setIndex(0);
    setStarted(true);
  };
  if (result?.ok) {
    const { percent, correct, total, coins, xp, passed, review } = result.data;
    const text = (id: string, values: string[]) => {
      const item = questions.find((question) => question.id === id);
      return item?.type === 'SHORT' || item?.type === 'ORDER' ? values[0] : values.map((value) => item?.options[Number(value)]).join(', ');
    };
    return (
      <div className="space-y-5">
        <div role="status" className="space-y-1">
          <h2 ref={title} tabIndex={-1} className="text-3xl font-bold outline-none">
            {passed ? t('passed') : t('failed')}
          </h2>
          <p className="text-muted tabular-nums">{t('result', { correct, total, percent })}</p>
          {coins + xp > 0 && <p className="font-bold">{t('reward', { coins, xp })}</p>}
        </div>
        <ol className="space-y-3">
          {questions.map((item, at) => {
            const mark = review.find((entry) => entry.id === item.id);
            if (!mark) return null;
            return (
              <li key={item.id} className="bg-surface-2 rounded-control flex gap-3 p-3">
                {mark.right ? (
                  <Check className="text-success size-5 shrink-0" aria-hidden="true" />
                ) : (
                  <X className="text-danger size-5 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="font-medium">
                    <span className="sr-only">{mark.right ? t('right') : t('wrong')}. </span>
                    {at + 1}. {item.prompt}
                  </p>
                  {!mark.right && mark.answers.length > 0 && (
                    <p className="text-sm font-medium">{t('rightAnswer', { answer: text(item.id, mark.answers) ?? '' })}</p>
                  )}
                  <p className="text-muted text-sm">{pick(mark, 'explanation', locale)}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            clear();
            setAnswers({});
            setStarted(false);
          }}
        >
          {t('start')}
        </button>
      </div>
    );
  }
  if (!started)
    return (
      <div className="space-y-4">
        {best !== null && <p className={`text-lg font-semibold ${best >= pass ? 'text-success' : ''}`}>{t('best', { percent: best })}</p>}
        <p>{t('rule', { pass })}</p>
        {retry ? (
          <p role="status" className="text-warning font-medium">
            {t.rich('retryIn', { time: () => <Countdown until={retry.until} minutes={retry.minutes} /> })}
          </p>
        ) : (
          <button type="button" className="btn btn-primary" onClick={start}>
            {t('start')}
          </button>
        )}
      </div>
    );

  const question = questions[index]!;
  const given = answers[question.id] ?? [];
  const answered = questions.filter((item) => answers[item.id]?.some((value) => value.trim())).length;
  const save = (value: string[]) => {
    const next = { ...answers, [question.id]: value };
    setAnswers(next);
    sessionStorage.setItem(storageKey, JSON.stringify(next));
  };
  const multiple = question.type === 'MULTIPLE';
  const toggle = (value: string) => save(multiple ? (given.includes(value) ? given.filter((item) => item !== value) : [...given, value]) : [value]);
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="text-muted flex justify-between text-sm tabular-nums">
          <p>{t('question', { current: index + 1, total: questions.length })}</p>
          {seconds !== null && <p className={left <= 10 ? 'text-danger font-bold' : ''}>{t('left', { time: clock(left) })}</p>}
        </div>
        <div className="bg-surface-2 h-2 overflow-hidden rounded-full" aria-hidden="true">
          <div className="bg-primary h-full rounded-full transition-[width] duration-200" style={{ width: `${(answered / questions.length) * 100}%` }} />
        </div>
      </div>
      {question.type === 'ORDER' ? (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold" lang="en">
            {question.prompt}
          </h2>
          <WordOrder
            key={question.id}
            words={question.options}
            value={given[0] ?? ''}
            onChange={(sentence) => save([sentence])}
            text={{ built: t('built'), pool: t('pool') }}
          />
        </div>
      ) : question.type === 'SHORT' ? (
        <div className="space-y-2">
          <h2 className="text-xl font-semibold" lang="en">
            {question.prompt}
          </h2>
          <label htmlFor="short-answer" className="text-sm font-medium">
            {t('answer')}
          </label>
          <input
            id="short-answer"
            className="field"
            lang="en"
            value={given[0] ?? ''}
            onChange={(event) => save([event.target.value])}
            maxLength={300}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
      ) : (
        <fieldset className="space-y-2.5" lang="en">
          <legend className="mb-3 text-xl font-semibold text-pretty">{question.prompt}</legend>
          {multiple && (
            <p className="text-muted text-sm" lang={locale}>
              {t('multiple')}
            </p>
          )}
          {question.options.map((option, at) => (
            <label
              key={`${question.id}-${at}`}
              className="border-border-strong bg-surface-2 has-checked:border-primary has-focus-visible:outline-focus-ring rounded-control flex min-h-12 cursor-pointer items-center gap-3 border-2 px-4 py-2 has-focus-visible:outline-3"
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={question.id}
                checked={given.includes(String(at))}
                onChange={() => toggle(String(at))}
                className="accent-primary size-5 shrink-0"
              />
              <span className="min-w-0 break-words">{option}</span>
            </label>
          ))}
        </fieldset>
      )}
      <FormError result={result} />
      <div className="flex justify-between gap-3">
        <button type="button" className="btn btn-secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          {t('previous')}
        </button>
        {index < questions.length - 1 ? (
          <button type="button" className="btn btn-primary" onClick={() => setIndex(index + 1)}>
            {t('next')}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" disabled={pending || answered < questions.length} onClick={() => void submit(answers)}>
            {t('submit')}
          </button>
        )}
      </div>
    </div>
  );
}
