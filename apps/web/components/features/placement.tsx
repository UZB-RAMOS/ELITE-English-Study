'use client';
import type { PlacementView } from '@voyage/db';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { POST } from '@/app/api/placement/route';
import { FormError } from '@/components/ui/form-error';
import { Mascot } from '@/components/ui/mascot';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

/** The server picks every question from the answers before it, so the browser never knows the right one. */
export function Placement({ name, first }: { name: string; first: PlacementView }) {
  const t = useTranslations('welcome');
  const router = useRouter();
  const [started, setStarted] = useState(first.number > 1);
  const [view, setView] = useState(first);
  const [option, setOption] = useState<number | null>(null);
  const { pending, result, run } = useRequest<PlacementView>();
  const heading = useRef<HTMLHeadingElement>(null);
  const { question } = view;
  useEffect(() => {
    if (started) heading.current?.focus();
  }, [started, question?.id]);

  if (!started || !question)
    return (
      <section className="card flex flex-col items-center gap-4 text-center">
        <Mascot pose="wave" className="size-48" />
        <h1 className="page-title">{t('hello', { name })}</h1>
        <p className="max-w-prose">{t('intro', { count: view.total })}</p>
        <button type="button" className="btn btn-sun min-h-14 px-8" onClick={() => setStarted(true)}>
          {t('start')}
        </button>
        <p className="text-muted max-w-prose text-sm">{t('skipNote')}</p>
      </section>
    );
  const next = async () => {
    if (option === null) return;
    const answer = await run(() => callRoute<typeof POST>('/api/placement', { questionId: question.id, option }));
    if (!answer.ok) return;
    setOption(null);
    if (answer.data.question) setView(answer.data);
    else router.refresh();
  };
  return (
    <section className="card space-y-5">
      <div className="space-y-2">
        <div className="text-muted flex justify-between text-sm tabular-nums">
          <p>{t('question', { number: view.number, total: view.total })}</p>
          <p>{t(`skill.${question.skill}`)}</p>
        </div>
        <div className="bg-surface-2 h-2 overflow-hidden rounded-full" aria-hidden="true">
          <div className="bg-sun h-full rounded-full transition-[width] duration-200" style={{ width: `${((view.number - 1) / view.total) * 100}%` }} />
        </div>
      </div>
      {question.passage && (
        <p lang="en" className="bg-surface-2 rounded-control p-4 leading-relaxed whitespace-pre-line">
          {question.passage}
        </p>
      )}
      <h1 ref={heading} tabIndex={-1} lang="en" className="text-xl font-semibold outline-none">
        {question.prompt}
      </h1>
      <div role="radiogroup" aria-label={question.prompt} lang="en" className="space-y-2">
        {question.options.map((text, at) => (
          <label
            key={text}
            className="border-border-strong bg-surface-2 has-checked:border-primary has-focus-visible:outline-focus-ring rounded-control flex min-h-12 cursor-pointer items-center gap-3 border-2 px-4 py-2 has-focus-visible:outline-3"
          >
            <input type="radio" name="option" checked={option === at} onChange={() => setOption(at)} className="accent-primary size-5 shrink-0" />
            {text}
          </label>
        ))}
      </div>
      <FormError result={result} />
      <button type="button" className="btn btn-primary w-full" disabled={pending || option === null} onClick={() => void next()}>
        {t('next')}
      </button>
    </section>
  );
}
