'use client';
import { Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { ModelView } from '@/components/three/model';
import { posterOf, STEP_NUMBERS, stepPicture, type StepNumber } from '@/lib/steps';

const SECONDS = 7;

/** Ten ways to learn, one 3D model each. A row of chips on a phone, a table of cells on a tablet, a tall list next to the model on a laptop. */
export function Formats() {
  const t = useTranslations('landing.formats');
  const steps = useTranslations('steps');
  const landing = useTranslations('landing');
  // The first name stands there from the first paint; only the names after it slide in.
  const [{ step, moved }, setStep] = useState<{ step: StepNumber; moved: boolean }>({ step: 1, moved: false });
  const [running, setRunning] = useState(false);
  const [seen, setSeen] = useState(false);
  const row = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const calm = document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => setRunning(!calm), 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!running || !seen) return;
    const timer = setInterval(() => !document.hidden && setStep((now) => ({ step: ((now.step % 10) + 1) as StepNumber, moved: true })), SECONDS * 1000);
    return () => clearInterval(timer);
  }, [running, seen, step]);
  // Only the row itself scrolls, never the page.
  useEffect(() => {
    const [list, chip] = [row.current, row.current?.children[step - 1] as HTMLElement | undefined];
    if (list && chip && list.scrollWidth > list.clientWidth) list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.clientWidth) / 2 });
  }, [step]);

  return (
    <div className="bento lg:grid-cols-12">
      <div
        className={`tile ${posterOf(step)} flex min-h-[29rem] flex-col justify-between gap-4 md:max-lg:min-h-[27rem] lg:order-last lg:col-span-7 lg:min-h-[40rem] lg:p-9 2xl:col-span-8`}
      >
        <ModelView
          scene="lesson"
          index={step}
          label={landing('model', { name: steps(`${step}`) })}
          picture={stepPicture(step)}
          zoom={1.02}
          onSeen={setSeen}
          className="absolute! inset-x-0 top-16 bottom-28 -z-10 md:max-lg:inset-y-0 md:max-lg:right-0 md:max-lg:left-[42%] lg:top-16 lg:bottom-20"
        />
        <div className="pointer-events-none flex items-start justify-between gap-4">
          <p key={step} className={`${moved ? 'animate-name' : ''} text-5xl font-bold tracking-[-0.05em] sm:text-6xl lg:text-7xl`}>
            {steps(`${step}`)}
          </p>
          <button
            type="button"
            onClick={() => setRunning(!running)}
            aria-label={running ? t('pause') : t('play')}
            title={running ? t('pause') : t('play')}
            className="bg-tile-deep rounded-control pointer-events-auto grid size-11 shrink-0 place-items-center"
          >
            {running ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
          </button>
        </div>
        <div className="pointer-events-none flex items-end justify-between gap-6">
          <p className="min-h-14 max-w-md text-lg leading-snug font-medium text-pretty sm:text-xl md:max-lg:max-w-[40%]">{t(`about.${step}`)}</p>
          <p className="shrink-0 max-lg:hidden">{landing('drag')}</p>
        </div>
      </div>
      <ol
        ref={row}
        aria-label={t('list')}
        className="lg:bg-surface lg:rounded-card relative flex gap-2 overflow-x-auto max-md:-mx-3 max-md:snap-x max-md:[scrollbar-width:none] max-md:px-3 md:grid md:grid-cols-5 md:overflow-visible lg:col-span-5 lg:grid-cols-1 lg:content-between lg:gap-0 lg:p-5 2xl:col-span-4"
      >
        {STEP_NUMBERS.map((number) => (
          <li key={number} className="shrink-0 max-md:snap-center">
            <button
              type="button"
              aria-pressed={number === step}
              onClick={() => {
                setRunning(false);
                setStep({ step: number, moved: true });
              }}
              className="bg-surface aria-pressed:bg-primary aria-pressed:text-primary-contrast rounded-control flex min-h-12 w-full items-center gap-3 px-4 text-left font-semibold md:max-lg:min-h-20 md:max-lg:flex-col md:max-lg:items-start md:max-lg:justify-between md:max-lg:p-3 lg:text-2xl lg:font-bold lg:tracking-[-0.03em] xl:min-h-14 xl:text-3xl"
            >
              <span aria-hidden="true" className="w-[1.4em] shrink-0 text-base font-medium tabular-nums max-md:hidden">
                {number}
              </span>
              {steps(`${number}`)}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
