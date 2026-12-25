'use client';
import { Star } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { POST } from '@/app/api/surveys/route';
import { Coins } from '@/components/ui/coins';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

const MAX = 2000;
interface Props {
  sessionId: string;
  lesson: string;
  group: string;
  reward: number;
}

export function SurveyCard({ sessionId, lesson, group, reward }: Props) {
  const t = useTranslations('survey');
  const router = useRouter();
  const [stars, setStars] = useState(0);
  const [answers, setAnswers] = useState<{ understood?: boolean; interesting?: boolean }>({});
  const [comment, setComment] = useState('');
  const { pending, result, run } = useRequest<{ coins: number }>();
  const { understood, interesting } = answers;
  const ready = stars > 0 && understood !== undefined && interesting !== undefined;
  const send = () => ready && run(() => callRoute<typeof POST>('/api/surveys', { sessionId, stars, comment, understood, interesting }));
  return (
    <section className="card flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-44">
        <h2 className="text-lg font-bold">{t('title')}</h2>
        <p className="text-muted truncate text-sm">
          {group}: {lesson}
        </p>
      </div>
      <Dialog
        title={t('title')}
        description={`${group}: ${lesson}`}
        onOpenChange={(open) => !open && result?.ok && router.refresh()}
        trigger={
          <button type="button" className="btn btn-primary shrink-0">
            {t('open')} <Coins count={reward} plus />
          </button>
        }
      >
        {result?.ok ? (
          <p role="status" className="text-success font-semibold">
            {t('thanks', { coins: result.data.coins })}
          </p>
        ) : (
          <div className="space-y-5">
            <fieldset>
              <legend className="mb-1 font-medium">{t('stars')}</legend>
              <div className="flex">
                {[1, 2, 3, 4, 5].map((value) => (
                  <label
                    key={value}
                    className="has-focus-visible:outline-focus-ring grid size-11 cursor-pointer place-items-center has-focus-visible:outline-3"
                  >
                    <input
                      type="radio"
                      name="stars"
                      value={value}
                      checked={stars === value}
                      onChange={() => setStars(value)}
                      className="sr-only"
                      aria-label={t('star', { count: value })}
                    />
                    <Star className={`size-7 ${value <= stars ? 'fill-coin text-coin' : 'text-border-strong'}`} aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
            {(['understood', 'interesting'] as const).map((key) => (
              <div key={key} role="group" aria-labelledby={`survey-${key}`} className="space-y-2">
                <p id={`survey-${key}`} className="font-medium">
                  {t(key)}
                </p>
                <div className="flex gap-2">
                  {[true, false].map((value) => (
                    <button
                      key={String(value)}
                      type="button"
                      aria-pressed={answers[key] === value}
                      onClick={() => setAnswers({ ...answers, [key]: value })}
                      className="btn btn-secondary aria-pressed:bg-primary aria-pressed:text-primary-contrast"
                    >
                      {value ? t('yes') : t('no')}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="space-y-1">
              <label htmlFor="survey-comment" className="font-medium">
                {t('comment')}
              </label>
              <textarea
                id="survey-comment"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={MAX}
                rows={3}
                className="field py-2"
              />
              <p className="text-muted text-right text-sm tabular-nums">
                {comment.length}/{MAX}
              </p>
            </div>
            <FormError result={result} />
            <button type="button" className="btn btn-primary w-full" disabled={!ready || pending} onClick={send}>
              {t('send')}
            </button>
          </div>
        )}
      </Dialog>
    </section>
  );
}
