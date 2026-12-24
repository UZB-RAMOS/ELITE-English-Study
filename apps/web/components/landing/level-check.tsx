'use client';
import { CEFR_LEVELS, CEFR_NAMES, climb, LADDER, type Cefr } from '@voyage/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { ModelView } from '@/components/three/model';
import { ContactLink } from '@/components/ui/contact-link';

const QUESTIONS = LADDER.flatMap(({ level, items }) => items.map(([prompt, ...options], index) => ({ level, prompt, options, turn: index })));
/** The right option is written first; the visitor sees it in another place every time. */
const mixed = (options: string[], turn: number) => options.map((_, index) => (index + turn) % options.length);

/** Stairs made of books. Without an account the visitor looks at every level, or climbs as high as the right answers carry. */
export function LevelCheck({ count }: { count: number }) {
  const t = useTranslations('landing.level');
  const [level, setLevel] = useState<Cefr>('A1');
  /** null: only looking. A list: the answers so far. */
  const [given, setGiven] = useState<boolean[] | null>(null);
  const [cheer, setCheer] = useState(0);
  const focus = useRef<HTMLParagraphElement>(null);
  const state = given && climb(given);
  const over = state?.over ?? false;
  const shown = state ? state.level : level;
  const question = given && !over ? QUESTIONS[given.length] : undefined;
  useEffect(() => {
    if (given) focus.current?.focus({ preventScroll: true });
  }, [given]);
  const answer = (right: boolean) => {
    const next = [...given!, right];
    const [before, after] = [climb(given!), climb(next)];
    if (after.level !== before.level) setCheer(cheer + 1);
    setGiven(next);
    if (after.over) setLevel(after.level);
  };
  return (
    <div className="bento lg:grid-cols-12">
      <div className="tile poster-gold min-h-[19rem] sm:min-h-[26rem] lg:col-span-7 lg:min-h-[38rem] 2xl:col-span-8">
        <ModelView
          scene="stairs"
          index={CEFR_LEVELS.indexOf(shown) + 1}
          cheer={cheer}
          label={t('stairs')}
          picture="/brand/stairs.webp"
          className="absolute! inset-0 -z-10"
        />
      </div>
      <div className="tile flex flex-col justify-between gap-8 lg:col-span-5 lg:p-9 2xl:col-span-4">
        {question ? (
          <>
            <div className="space-y-3">
              <p className="text-muted font-medium">{t('question')}</p>
              <p ref={focus} tabIndex={-1} lang="en" className="text-3xl leading-tight font-bold tracking-[-0.035em] outline-none sm:text-4xl">
                {question.prompt}
              </p>
            </div>
            <div className="grid gap-2" lang="en">
              {mixed(question.options, given!.length + 1).map((index) => (
                <button
                  key={question.options[index]}
                  type="button"
                  className="bg-surface-2 hover:bg-primary hover:text-primary-contrast rounded-control min-h-16 px-5 text-left text-xl font-semibold"
                  onClick={() => answer(index === 0)}
                >
                  {question.options[index]}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="space-y-5">
              {!over && (
                <div role="group" aria-label={t('title')} className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-3">
                  {CEFR_LEVELS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={item === level}
                      onClick={() => setLevel(item)}
                      className="bg-surface-2 aria-pressed:bg-primary aria-pressed:text-primary-contrast rounded-control min-h-12 font-bold whitespace-nowrap"
                    >
                      {CEFR_NAMES[item]}
                    </button>
                  ))}
                </div>
              )}
              <div aria-live="polite">
                <p ref={focus} tabIndex={-1} className={`${over ? 'text-5xl sm:text-6xl' : 'text-7xl sm:text-8xl'} font-bold tracking-[-0.055em] outline-none`}>
                  {over ? t('result', { level: CEFR_NAMES[shown] }) : CEFR_NAMES[shown]}
                </p>
                <p className="mt-3 text-xl leading-snug text-pretty">{t(`can.${shown}`)}</p>
                {over && <p className="text-muted mt-4">{t('note', { count })}</p>}
              </div>
            </div>
            {over ? (
              <div className="flex flex-wrap gap-3">
                <ContactLink draft={t('draft', { level: CEFR_NAMES[shown] })} className="btn btn-sun min-h-14 px-6 text-lg max-sm:w-full">
                  {t('action')}
                </ContactLink>
                <button type="button" className="btn btn-secondary min-h-14 max-sm:w-full" onClick={() => setGiven([])}>
                  {t('again')}
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-primary min-h-14 text-lg" onClick={() => setGiven([])}>
                {t('start')}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
