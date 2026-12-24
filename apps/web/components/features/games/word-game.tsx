'use client';
import type { SavedGame } from '@voyage/db';
import type { WordGameKey } from '@voyage/shared';
import type { WordView } from '@voyage/shared/games/words';
import { Check, Heart, Volume2, X } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/lib/client-api';
import { toast } from '@/lib/toast';

interface BoardProps {
  view: WordView;
  busy: boolean;
  act: (action: string) => void;
}
const MARK = {
  HIT: 'bg-success border-success text-bg',
  NEAR: 'bg-warning border-warning text-bg',
  MISS: 'bg-surface-2 border-border-strong text-text',
};
const LETTERS = [...'abcdefghijklmnopqrstuvwxyz'];

function Lives({ left, max }: { left: number; max: number }) {
  const t = useTranslations('games');
  return (
    <p className="flex items-center gap-1">
      <span className="sr-only">{t('lives', { count: left })}</span>
      {Array.from({ length: max }, (_, index) => (
        <Heart key={index} className={`size-5 ${index < left ? 'text-danger fill-current' : 'text-border-strong'}`} aria-hidden="true" />
      ))}
    </p>
  );
}

/** One field and one button: used where the student types a whole word. */
function WordField({ label, busy, length, act }: { label: string; busy: boolean; length?: number; act: (action: string) => void }) {
  const t = useTranslations('games');
  const [value, setValue] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = value.trim();
    if (busy || !text || (length && text.length !== length)) return;
    setValue('');
    act(text);
    field.current?.focus();
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end justify-center gap-3">
      <label className="grid min-w-0 flex-1 basis-48 gap-1 text-left text-sm font-medium">
        {label}
        <input
          ref={field}
          lang="en"
          value={value}
          maxLength={length ?? 40}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => setValue(event.target.value.replace(/[^a-z]/gi, ''))}
          className="field text-lg"
        />
      </label>
      <button type="submit" className="btn btn-primary min-h-12" disabled={busy || (length ? value.length !== length : !value)}>
        {t('check')}
      </button>
    </form>
  );
}

function Guess({ view, busy, act }: BoardProps) {
  const t = useTranslations('games');
  const [rows, size] = [view.rows!, view.length!];
  return (
    <div className="space-y-5">
      <p className="text-center text-lg">{t('hint', { meaning: view.hint!.meaning })}</p>
      <ol className="mx-auto grid w-fit gap-2" aria-label={t('guesses')}>
        {Array.from({ length: view.max }, (_, row) => (
          <li key={row} className="flex gap-2">
            {Array.from({ length: size }, (_, column) => {
              const guess = rows[row];
              const mark = guess?.marks[column];
              return (
                <span
                  key={column}
                  aria-label={guess && mark ? t(`mark.${mark}`, { letter: guess.text[column]!.toUpperCase() }) : undefined}
                  role={guess ? 'img' : undefined}
                  className={`font-display rounded-control relative grid size-10 place-items-center border-2 text-xl font-extrabold uppercase sm:size-12 ${mark ? `${MARK[mark]} animate-tile` : 'border-border-strong'}`}
                >
                  {guess?.text[column]}
                  {mark === 'NEAR' && <span className="absolute right-1 bottom-0.5 size-1.5 rounded-full bg-current" aria-hidden="true" />}
                  {mark === 'HIT' && <Check className="absolute right-0.5 bottom-0.5 size-3" aria-hidden="true" />}
                </span>
              );
            })}
          </li>
        ))}
      </ol>
      {!view.done && <WordField label={t('wordOf', { count: size })} length={size} busy={busy} act={act} />}
    </div>
  );
}

function Hangman({ view, busy, act }: BoardProps) {
  const t = useTranslations('games');
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const letter = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey || event.altKey || busy || view.done) return;
    if (/^[a-z]$/.test(letter) && !view.used!.includes(letter)) act(letter);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
  const known = view.letters!;
  return (
    <div className="space-y-5 text-center">
      <p className="text-lg">{t('hint', { meaning: view.hint!.meaning })}</p>
      <p role="img" aria-label={known.map((letter) => letter ?? t('hidden')).join(', ')} className="flex flex-wrap justify-center gap-1.5">
        {known.map((letter, index) => (
          <span
            key={index}
            className="font-display border-border-strong grid h-12 w-8 place-items-center border-b-4 text-2xl font-extrabold uppercase sm:w-10 sm:text-3xl"
          >
            {letter}
          </span>
        ))}
      </p>
      {!view.done && (
        <div role="group" aria-label={t('letters')} className="grid grid-cols-7 gap-1.5 sm:grid-cols-9">
          {LETTERS.map((letter) => {
            const used = view.used!.includes(letter);
            const right = used && known.includes(letter);
            return (
              <button
                key={letter}
                type="button"
                lang="en"
                disabled={used || busy}
                onClick={() => act(letter)}
                className={`rounded-control min-h-11 border font-bold uppercase ${right ? 'bg-success text-bg border-success' : used ? 'text-muted border-border line-through' : 'bg-surface-2 border-border-strong'}`}
              >
                {letter}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Match({ view, busy, act }: BoardProps) {
  const t = useTranslations('games');
  const [left, setLeft] = useState<number | null>(null);
  const done = (side: 0 | 1, index: number) => view.matched!.some((pair) => pair[side] === index);
  const cell = 'rounded-control min-h-14 w-full border-2 px-3 py-2 text-left font-semibold break-words';
  const tone = (matched: boolean, picked: boolean) =>
    matched ? 'border-success text-success' : picked ? 'bg-primary text-primary-contrast border-primary' : 'bg-surface-2 border-border-strong';
  return (
    <div className="space-y-4">
      <p>{t('matchHint')}</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <ul className="space-y-2" lang="en" aria-label={t('wordsSide')}>
          {view.left!.map((word, index) => (
            <li key={index}>
              <button
                type="button"
                aria-pressed={left === index}
                disabled={busy || view.done || done(0, index)}
                onClick={() => setLeft(left === index ? null : index)}
                className={`${cell} ${tone(done(0, index), left === index)}`}
              >
                {word}
              </button>
            </li>
          ))}
        </ul>
        <ul className="space-y-2" aria-label={t('meaningsSide')}>
          {view.right!.map((meaning, index) => (
            <li key={index}>
              <button
                type="button"
                disabled={busy || view.done || done(1, index) || left === null}
                onClick={() => {
                  act(`${left}:${index}`);
                  setLeft(null);
                }}
                className={`${cell} ${tone(done(1, index), false)}`}
              >
                {meaning}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p role="status" className="min-h-6 font-medium">
        {view.last && !view.done ? t(view.last.right ? 'pairRight' : 'pairWrong') : ''}
      </p>
    </div>
  );
}

function Feedback({ view }: { view: WordView }) {
  const t = useTranslations('games');
  if (!view.last) return <p role="status" className="min-h-6" />;
  return (
    <p role="status" className={`flex min-h-6 items-start gap-2 font-medium ${view.last.right ? 'text-success' : 'text-danger'}`}>
      {view.last.right ? <Check className="size-5 shrink-0" aria-hidden="true" /> : <X className="size-5 shrink-0" aria-hidden="true" />}
      <span>
        {t(view.last.right ? 'answerRight' : 'answerWrong')} <span lang="en">{view.last.answer}</span>
      </span>
    </p>
  );
}

function Spelling({ view, busy, act }: BoardProps) {
  const t = useTranslations('games');
  const audio = useRef<HTMLAudioElement | null>(null);
  const [failed, setFailed] = useState(false);
  const source = view.hint?.audio;
  const listen = () => {
    audio.current?.pause();
    audio.current = new Audio(source!);
    audio.current.play().then(
      () => setFailed(false),
      () => setFailed(true),
    );
  };
  return (
    <div className="space-y-5">
      {view.hint && (
        <div className="space-y-3 text-center">
          {source && (
            <button type="button" className="btn btn-secondary min-h-14" onClick={listen}>
              <Volume2 className="size-6" aria-hidden="true" />
              {t('listen')}
            </button>
          )}
          <p className="text-xl font-bold">{view.hint.meaning}</p>
          <p className="text-muted" lang="en">
            {view.hint.ipa}
          </p>
          {failed && <p className="text-warning text-sm">{t('audioFailed')}</p>}
        </div>
      )}
      <Feedback view={view} />
      {!view.done && <WordField label={t('spellIt')} busy={busy} act={act} />}
    </div>
  );
}

function Sentence({ view, busy, act }: BoardProps) {
  const t = useTranslations('games');
  const [picked, setPicked] = useState<number[]>([]);
  const tokens = view.tokens ?? [];
  const chip = 'rounded-control bg-surface min-h-11 border-2 px-3 font-semibold';
  return (
    <div className="space-y-5">
      {view.hint && <p className="text-lg">{t('sentenceHint', { meaning: view.hint.meaning })}</p>}
      {!view.done && (
        <>
          <div role="group" aria-label={t('yourSentence')} lang="en" className="bg-surface-2 rounded-card flex min-h-20 flex-wrap content-start gap-2 p-3">
            {picked.map((index, place) => (
              <button key={index} type="button" className={`${chip} border-primary`} onClick={() => setPicked(picked.filter((_, at) => at !== place))}>
                {tokens[index]}
              </button>
            ))}
          </div>
          <div role="group" aria-label={t('wordsSide')} lang="en" className="flex min-h-12 flex-wrap gap-2">
            {tokens.map((token, index) =>
              picked.includes(index) ? null : (
                <button key={index} type="button" className={`${chip} border-border-strong`} onClick={() => setPicked([...picked, index])}>
                  {token}
                </button>
              ),
            )}
          </div>
        </>
      )}
      <Feedback view={view} />
      {!view.done && (
        <button
          type="button"
          className="btn btn-primary min-h-12 w-full sm:w-auto"
          disabled={busy || picked.length !== tokens.length}
          onClick={() => act(picked.map((index) => tokens[index]).join(' '))}
        >
          {t('check')}
        </button>
      )}
    </div>
  );
}
const BOARDS: Record<WordGameKey, (props: BoardProps) => React.ReactNode> = {
  'word-guess': Guess,
  'word-match': Match,
  'spelling-bee': Spelling,
  hangman: Hangman,
  'sentence-builder': Sentence,
};

/** The whole game lives on the server. This screen sends one action at a time and draws what comes back. */
export function WordGame({ game, saved }: { game: WordGameKey; saved: SavedGame | null }) {
  const t = useTranslations();
  const router = useRouter();
  const [play, setPlay] = useState<SavedGame | null>(saved);
  const [reward, setReward] = useState({ xp: 0, coins: 0 });
  const [busy, setBusy] = useState(false);
  const view = play?.view;
  const start = async () => {
    setBusy(true);
    const result = await callApi<SavedGame>(`/api/games/${game}`);
    setBusy(false);
    if (!result.ok) return toast(t(`errors.${result.code}`), 'bad');
    setReward({ xp: 0, coins: 0 });
    setPlay(result.data);
  };
  const act = async (action: string) => {
    if (busy || !play) return;
    setBusy(true);
    const result = await callApi<SavedGame & { xp: number; coins: number }>(`/api/games/sessions/${play.id}`, { action });
    setBusy(false);
    if (!result.ok) return toast(t(`errors.${result.code}`), 'bad');
    setPlay({ id: result.data.id, view: result.data.view });
    if (!result.data.view.done) return;
    setReward({ xp: result.data.xp, coins: result.data.coins });
    router.refresh();
  };
  if (!view)
    return (
      <section className="card flex flex-col items-center gap-4 text-center">
        <Image
          src={`/games/${game}.webp`}
          alt=""
          width={640}
          height={400}
          priority
          sizes="28rem"
          className="rounded-control aspect-[8/5] w-full max-w-md object-cover"
        />
        <p className="max-w-prose">{t(`games.about.${game}`)}</p>
        <button type="button" className="btn btn-sun min-h-12 px-8!" disabled={busy} onClick={() => void start()}>
          {t('games.start')}
        </button>
      </section>
    );
  const Board = BOARDS[game];
  const won = view.score > 0;
  return (
    <section className="card space-y-5">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <p className="font-semibold tabular-nums">
          {view.steps > 1 ? t('games.progress', { done: game === 'word-match' ? view.score : view.step, total: view.steps }) : ''}
        </p>
        {view.livesLeft !== null && game !== 'word-guess' && <Lives left={view.livesLeft} max={game === 'word-match' ? 4 : view.max} />}
      </div>
      <Board key={`${play.id}:${view.step}`} view={view} busy={busy} act={(action) => void act(action)} />
      {view.done && (
        <div className="border-border space-y-4 border-t pt-5">
          <div role="status" className="text-center">
            <h2 className="text-2xl font-bold">{t(won ? 'games.won' : 'games.notWon')}</h2>
            {view.steps > 1 && <p className="tabular-nums">{t('games.result', { score: view.score, max: view.steps })}</p>}
            {reward.xp + reward.coins > 0 && <p className="mt-1 text-lg font-bold">{t('games.reward', { xp: reward.xp, coins: reward.coins })}</p>}
          </div>
          <ul className="divide-border divide-y">
            {view.answers!.map((word) => (
              <li key={word.lemma} className="flex flex-wrap items-baseline gap-x-3 py-2">
                <b lang="en">{word.lemma}</b>
                <span className="text-muted text-sm" lang="en">
                  {word.ipa}
                </span>
                <span className="ml-auto">{word.meaning}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => void start()}>
            {t('games.again')}
          </button>
        </div>
      )}
    </section>
  );
}
