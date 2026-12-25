'use client';
import type { QuizSection } from '@voyage/shared';
import { Check, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { POST } from '@/app/api/practice/answers/route';
import { CoinGlyph } from '@/components/ui/glyphs';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

interface Result {
  percent: number;
  passed: boolean;
  right: boolean[];
  xp: number;
  coins: number;
}
interface Props {
  kind: QuizSection;
  slug: string;
  questions: { prompt: string; options: string[] }[];
  passPercent: number;
}
/** The questions of one task from any section with right and wrong answers. The server checks them and says what was earned. */
export function QuizForm({ kind, slug, questions, passPercent }: Props) {
  const t = useTranslations('practice');
  const router = useRouter();
  const [answers, setAnswers] = useState<number[]>(() => questions.map(() => -1));
  const { pending, result, run, clear } = useRequest<Result>();
  const done = result?.ok ? result.data : null;
  const send = async () => {
    const answer = await run(() => callRoute<typeof POST>('/api/practice/answers', { kind, slug, answers }));
    // The coins are said next to the result; the refresh brings the new balance and the link to the next task.
    if (answer.ok) router.refresh();
  };
  const again = () => {
    clear();
    setAnswers(questions.map(() => -1));
  };
  return (
    <div className="space-y-6">
      {questions.map((question, index) => (
        <fieldset key={question.prompt} lang="en" disabled={Boolean(done)} className="space-y-2">
          <legend className="mb-2 flex items-center gap-2 text-lg font-semibold">
            {done &&
              (done.right[index] ? (
                <Check className="text-success size-5 shrink-0" aria-hidden="true" />
              ) : (
                <X className="text-danger size-5 shrink-0" aria-hidden="true" />
              ))}
            {index + 1}. {question.prompt}
          </legend>
          {question.options.map((option, at) => (
            <label
              key={option}
              className="border-border-strong bg-surface-2 has-checked:border-primary has-focus-visible:outline-focus-ring rounded-control flex min-h-12 cursor-pointer items-center gap-3 border-2 px-4 py-2 has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name={`${slug}-${index}`}
                checked={answers[index] === at}
                onChange={() => setAnswers(answers.map((value, place) => (place === index ? at : value)))}
                className="accent-primary size-5 shrink-0"
              />
              {option}
            </label>
          ))}
        </fieldset>
      ))}
      <FormError result={result} />
      <div role="status" className="space-y-1 empty:hidden">
        {done && (
          <>
            <p className="text-xl font-bold">{t('score', { percent: done.percent })}</p>
            {done.coins > 0 && (
              <p className="flex items-center gap-2 text-2xl font-bold tabular-nums">
                <CoinGlyph className="size-8 shrink-0" />
                {t('reward', { coins: done.coins, xp: done.xp })}
              </p>
            )}
            {!done.passed && <p>{t('notYet', { percent: passPercent })}</p>}
          </>
        )}
      </div>
      {done ? (
        <button type="button" className="btn btn-secondary" onClick={again}>
          {t('again')}
        </button>
      ) : (
        <button type="button" className="btn btn-primary" disabled={pending || answers.includes(-1)} onClick={() => void send()}>
          {t('check')}
        </button>
      )}
    </div>
  );
}
