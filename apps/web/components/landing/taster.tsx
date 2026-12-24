'use client';
import { sentenceKey, TASTER, TASTER_STEPS, tasterAudio, type TasterStep } from '@voyage/shared';
import { Check, Mic, Play, Snail, Square, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { WordOrder } from '@/components/lesson/word-order';
import { ModelView } from '@/components/three/model';
import { ContactLink } from '@/components/ui/contact-link';
import { playTone } from '@/lib/sound';
import { stepPicture, type StepNumber } from '@/lib/steps';
import { useRecorder } from '@/lib/use-recorder';

/** The 3D model of every step, by its number in the row of lesson models, and the colour of the tile. */
const LOOK: Record<TasterStep, [model: StepNumber, poster: string]> = {
  listen: [3, 'poster-cream'],
  word: [2, 'poster-ink'],
  order: [7, 'poster-gold'],
  type: [6, 'poster-bronze'],
  say: [4, 'poster-umber'],
  reply: [8, 'poster-ink'],
};
/** Speaking has no wrong answer here: the visitor is the only one who hears it. */
const GRADED = TASTER_STEPS.length - 1;
const MEANINGS = ['book', 'friend', 'house'] as const;
let playing: HTMLAudioElement | undefined;
const play = (url: string, rate = 1) => {
  playing?.pause();
  playing = new Audio(url);
  playing.playbackRate = rate;
  // A blocked or broken sound must not stop the lesson: the text is on the screen after the answer.
  playing.play().catch(() => undefined);
};

/** A whole lesson on the front page: six tasks, no account, nothing sent and nothing saved. */
export function Taster() {
  const t = useTranslations('landing.lesson');
  const landing = useTranslations('landing');
  const steps = useTranslations('steps');
  const [at, setAt] = useState(0);
  const [answer, setAnswer] = useState('');
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [right, setRight] = useState(0);
  const [cheer, setCheer] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
  }, [at]);

  const step = TASTER_STEPS[at];
  const [model, poster] = step ? LOOK[step] : ([10, 'poster-cream'] as const);
  const total = TASTER_STEPS.length;
  const go = (next: number) => {
    playing?.pause();
    moved.current = true;
    setAnswer('');
    setVerdict(null);
    setAt(next);
  };
  const correct = (): boolean => {
    if (step === 'word') return answer === 'friend';
    if (step === 'order') return TASTER.order.answers.some((sentence) => sentenceKey(sentence) === sentenceKey(answer));
    if (step === 'type') return TASTER.type.answers.some((word) => word === answer.trim().toLowerCase());
    if (step === 'listen' || step === 'reply') return Number(answer) === TASTER[step].right;
    return true;
  };
  const check = () => {
    const good = correct();
    setVerdict(good);
    playTone(good ? 'good' : 'bad');
    if (good) setCheer(cheer + 1);
    if (good) setRight(right + 1);
  };
  /** What stands behind “The right answer:”. */
  const solution =
    step === 'word'
      ? t('option.friend')
      : step === 'order'
        ? TASTER.order.answers[0]
        : step === 'type'
          ? TASTER.type.answers[0]
          : step === 'listen' || step === 'reply'
            ? TASTER[step].options[TASTER[step].right]
            : '';
  const done = verdict !== null;
  const choices = (options: readonly string[], keys: readonly string[], win: string, lang?: string) => (
    <div role="group" aria-label={step && t(`task.${step}`)} className="grid gap-2" lang={lang}>
      {options.map((option, index) => {
        const [key, chosen] = [keys[index]!, answer === keys[index]];
        const look = !done
          ? chosen
            ? 'bg-tile-deep border-current'
            : 'bg-tile-deep border-transparent'
          : key === win
            ? 'bg-on-tile text-tile border-transparent'
            : chosen
              ? 'border-current'
              : 'bg-tile-deep border-transparent';
        return (
          <button
            key={key}
            type="button"
            aria-pressed={chosen}
            disabled={done}
            onClick={() => setAnswer(key)}
            className={`rounded-control flex min-h-14 items-center justify-between gap-3 border-2 px-4 py-2 text-left text-lg font-semibold sm:text-xl ${look}`}
          >
            {option}
            {done && key === win && <Check className="size-6 shrink-0" aria-hidden="true" />}
            {done && chosen && key !== win && <X className="size-6 shrink-0" aria-hidden="true" />}
            {!done && chosen && <span className="size-3 shrink-0 rounded-full bg-current" />}
          </button>
        );
      })}
    </div>
  );
  const numbers = (list: readonly string[]) => list.map((_, index) => String(index));

  return (
    <div
      className={`tile ${poster} grid content-start gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-x-7 lg:grid-cols-[12rem_minmax(0,1fr)_minmax(0,20rem)] lg:gap-x-9 lg:p-9 xl:grid-cols-[14rem_minmax(0,1fr)_minmax(0,28rem)] 2xl:grid-cols-[16rem_minmax(0,1fr)_minmax(0,36rem)]`}
    >
      {/* Thin bars like in a story on small screens, a list with names from a laptop on. */}
      <ol aria-label={t('steps')} className="flex gap-1.5 md:max-lg:col-span-2 lg:flex-col lg:justify-center">
        {TASTER_STEPS.map((name, index) => (
          <li key={name} aria-current={index === at ? 'step' : undefined} className="flex-1 lg:flex-none">
            <span className={`block h-1.5 rounded-full lg:hidden ${index <= at ? 'bg-on-tile' : 'bg-tile-deep'}`} />
            <span
              className={`rounded-control flex min-h-12 items-center gap-3 px-3 text-lg font-semibold max-lg:sr-only ${index === at ? 'bg-on-tile text-tile' : ''}`}
            >
              <span className="w-5 shrink-0 tabular-nums">{index < at ? <Check className="size-5" aria-hidden="true" /> : index + 1}</span>
              {t(`step.${name}`)}
            </span>
          </li>
        ))}
      </ol>
      <ModelView
        scene="lesson"
        index={model}
        cheer={cheer}
        label={landing('model', { name: steps(`${model}`) })}
        picture={stepPicture(model)}
        className="relative -mx-3 h-[24svh] min-h-44 md:mx-0 md:h-auto lg:order-last lg:-my-6 lg:-mr-7"
      />
      <div className="flex min-h-[25rem] flex-col justify-between gap-6 md:min-h-[30rem] lg:min-h-[34rem]">
        {step ? (
          <>
            <div className="space-y-5">
              <div>
                <p className="font-medium tabular-nums">{t('progress', { number: at + 1, total })}</p>
                <h3 ref={heading} tabIndex={-1} className="mt-1 text-3xl font-bold tracking-[-0.04em] text-balance outline-none sm:text-4xl xl:text-5xl">
                  {t(`task.${step}`)}
                </h3>
              </div>
              {(step === 'listen' || step === 'say' || step === 'reply') && (
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="btn btn-poster min-h-14 text-lg" onClick={() => play(tasterAudio(step))}>
                    <Play className="size-5 fill-current" aria-hidden="true" />
                    {t('play')}
                  </button>
                  <button type="button" className="btn bg-tile-deep min-h-14" onClick={() => play(tasterAudio(step), 0.7)}>
                    <Snail className="size-5" aria-hidden="true" />
                    {t('slow')}
                  </button>
                </div>
              )}
              {step === 'listen' && choices(TASTER.listen.options, numbers(TASTER.listen.options), String(TASTER.listen.right), 'en')}
              {step === 'word' && (
                <>
                  <button type="button" className="group flex flex-wrap items-center gap-x-4 text-left" onClick={() => play(tasterAudio('word'))}>
                    <span lang="en" className="text-6xl font-bold tracking-[-0.05em] sm:text-7xl">
                      {TASTER.word.word}
                    </span>
                    <span className="inline-flex items-center gap-2 text-xl">
                      /{TASTER.word.ipa}/
                      <span className="bg-on-tile text-tile grid size-11 place-items-center rounded-full">
                        <Play className="size-5 fill-current" aria-hidden="true" />
                        <span className="sr-only">{t('play')}</span>
                      </span>
                    </span>
                  </button>
                  {choices(
                    MEANINGS.map((key) => t(`option.${key}`)),
                    MEANINGS,
                    'friend',
                  )}
                </>
              )}
              {step === 'order' && (
                <>
                  <p className="text-lg">{t('meaning')}</p>
                  <WordOrder
                    words={TASTER.order.words}
                    value={answer}
                    onChange={setAnswer}
                    disabled={done}
                    large
                    text={{ built: t('built'), pool: t('pool') }}
                  />
                </>
              )}
              {step === 'type' && (
                <form
                  lang="en"
                  className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-4 text-4xl font-bold tracking-[-0.04em] sm:text-6xl"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!done && answer.trim()) check();
                  }}
                >
                  <span>{TASTER.type.before}</span>
                  <input
                    aria-label={t('field')}
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value.slice(0, 12))}
                    readOnly={done}
                    autoCapitalize="none"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    className="bg-tile-deep rounded-control h-[1.6em] w-[3.2em] border-b-4 border-current px-3 text-center"
                  />
                  <span>{TASTER.type.after}</span>
                </form>
              )}
              {step === 'say' && <Say />}
              {step === 'reply' && (
                <>
                  <p lang="en" className="bg-on-tile text-tile rounded-card w-fit rounded-bl-none px-5 py-3 text-2xl font-bold sm:text-3xl">
                    {TASTER.reply.say}
                  </p>
                  {choices(TASTER.reply.options, numbers(TASTER.reply.options), String(TASTER.reply.right), 'en')}
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div role="status" className="min-w-0 flex-1 basis-60">
                {done && step !== 'say' && (
                  <>
                    <p className="text-xl font-bold">{verdict ? t('right') : t('wrong', { answer: solution })}</p>
                    <p>{t(`why.${step}`)}</p>
                  </>
                )}
              </div>
              {done || step === 'say' ? (
                <button type="button" className="btn btn-poster min-h-14 text-lg max-sm:w-full" onClick={() => go(at + 1)}>
                  {step === 'say' ? t('said') : t('next')}
                </button>
              ) : (
                <button type="button" className="btn btn-poster min-h-14 text-lg max-sm:w-full" disabled={!answer.trim()} onClick={check}>
                  {t('check')}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div>
              <h3 ref={heading} tabIndex={-1} className="display-2 outline-none">
                {t('done', { right, total: GRADED })}
              </h3>
              <p className="mt-4 max-w-md text-xl">{t('doneText')}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ContactLink draft={t('draft', { right, total: GRADED })} className="btn btn-poster min-h-14 text-lg max-sm:w-full">
                {t('doneAction')}
              </ContactLink>
              <button
                type="button"
                className="btn bg-tile-deep min-h-14 max-sm:w-full"
                onClick={() => {
                  setRight(0);
                  go(0);
                }}
              >
                {t('again')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Say it, stop, and hear yourself next to the speaker. The ring grows with the voice. */
function Say() {
  const t = useTranslations('landing.lesson');
  const ring = useRef<HTMLSpanElement>(null);
  const { seconds, url, problem, start, stop } = useRecorder({
    maxSeconds: 10,
    onLevel: (level) => ring.current?.style.setProperty('transform', `scale(${1 + level * 0.7})`),
  });
  const recording = seconds !== null;
  return (
    <div className="space-y-5">
      <p lang="en" className="text-4xl leading-none font-bold tracking-[-0.045em] sm:text-5xl">
        {TASTER.say.say}
      </p>
      <div className="flex flex-wrap items-center gap-5 pt-2">
        <button
          type="button"
          onClick={() => (recording ? stop() : void start())}
          className="bg-on-tile text-tile relative grid size-20 shrink-0 place-items-center rounded-full"
          aria-label={recording ? t('stop') : t('record')}
        >
          <span ref={ring} className="absolute inset-0 -z-10 rounded-full bg-(--tile-accent) opacity-60 transition-transform duration-75" />
          {recording ? <Square className="size-7 fill-current" aria-hidden="true" /> : <Mic className="size-8" aria-hidden="true" />}
        </button>
        <p className="text-lg font-semibold" role="timer">
          {recording ? `0:${String(seconds).padStart(2, '0')}` : t('record')}
        </p>
        {url && (
          <button type="button" className="btn bg-tile-deep min-h-14" onClick={() => play(url)}>
            <Play className="size-5 fill-current" aria-hidden="true" />
            {t('mine')}
          </button>
        )}
      </div>
      <p role={problem ? 'alert' : undefined}>{problem ? t('noMic') : t('sayNote')}</p>
    </div>
  );
}
