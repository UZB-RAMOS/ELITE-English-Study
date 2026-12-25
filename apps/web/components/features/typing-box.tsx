'use client';
import { correctCells, isComplete, pressKey, startTyping, type Keystroke, type TypingRules, type TypingState } from '@voyage/shared';
import { useTranslations } from 'next-intl';
import { memo, useEffect, useRef, useState } from 'react';

interface Props {
  text: string;
  seconds: number | null;
  rules: TypingRules;
  speedometer?: boolean;
  lang?: string;
  onProgress?: (share: number) => void;
  onKey?: (stroke: Keystroke) => void;
  onFinish: (log: Keystroke[]) => void;
}
const LINE = 1.75;

const Characters = memo(function Characters({ text, state }: { text: string; state: TypingState }) {
  const at = state.cells.length;
  // Words never break in the middle, so the caret does not jump while typing.
  const words: { char: string; index: number }[][] = [[]];
  [...text.normalize('NFC')].forEach((char, index) => {
    words.at(-1)!.push({ char, index });
    if (char === ' ' || char === '\n') words.push([]);
  });
  return words.map((word, number) => (
    <span key={number} className="inline-block">
      {word.map(({ char, index }) => {
        const cell = state.cells[index];
        const wrong = cell !== undefined && cell !== state.target[index];
        const tone = index >= at ? 'text-muted' : wrong ? 'text-danger underline decoration-2 underline-offset-4' : 'text-text';
        const caret = index === at;
        return (
          <span
            key={index}
            data-caret={caret || undefined}
            className={`${tone} ${caret ? 'border-primary border-l-2' : 'border-l-2 border-transparent'} -ml-0.5 whitespace-pre`}
          >
            {caret && state.extra && <span className="text-danger underline decoration-2">{state.extra}</span>}
            {char === ' ' && wrong ? <span className="bg-danger/40"> </span> : char}
          </span>
        );
      })}
    </span>
  ));
});

/** Draws the shared typing engine and records the keystrokes. The server computes the final numbers. */
export function TypingBox({ text, seconds, rules, speedometer = true, lang = 'en', onProgress, onKey, onFinish }: Props) {
  const t = useTranslations('typing');
  const [state, setState] = useState(() => startTyping(text));
  const [clock, setClock] = useState(0);
  const [started, setStarted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const live = useRef(state);
  const log = useRef<Keystroke[]>([]);
  const last = useRef(0);
  const begin = useRef(0);
  const ended = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const view = useRef<HTMLDivElement>(null);

  const finish = () => {
    if (ended.current) return;
    ended.current = true;
    onFinish(log.current);
  };
  const press = (key: string) => {
    if (ended.current) return;
    const now = performance.now();
    if (!begin.current) {
      begin.current = now;
      last.current = now;
      setStarted(true);
    }
    if (seconds !== null && now - begin.current >= seconds * 1000) return;
    const next = pressKey(live.current, key, rules);
    if (next === live.current) return;
    const stroke: Keystroke = [Math.round(now - last.current), key];
    log.current.push(stroke);
    onKey?.(stroke);
    last.current = now;
    live.current = next;
    setState(next);
    onProgress?.(correctCells(next) / next.target.length);
    if (isComplete(next)) finish();
  };
  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (!started) return;
    const timer = setInterval(() => {
      const spent = performance.now() - begin.current;
      setClock(spent);
      if (seconds !== null && spent >= seconds * 1000) {
        clearInterval(timer);
        finish();
      }
      if (ended.current) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
    // `finish` reads refs only; the timer must not restart on every key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, seconds]);
  useEffect(() => {
    const box = view.current;
    const caret = box?.querySelector<HTMLElement>('[data-caret]');
    if (box && caret) box.scrollTop = Math.max(0, caret.offsetTop - caret.offsetHeight * 1.2);
  }, [state]);

  const left = seconds === null ? Math.floor(clock / 1000) : Math.max(0, Math.ceil(seconds - clock / 1000));
  const wpm = clock > 1500 ? Math.round(correctCells(state) / 5 / (clock / 60_000)) : 0;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4 text-lg font-bold tabular-nums">
        <span>
          <span className="sr-only">{seconds === null ? t('elapsed') : t('left')}: </span>
          {t('seconds', { count: left })}
        </span>
        {speedometer && <span className="text-accent">{t('wpm', { wpm })}</span>}
      </div>
      <div className="relative">
        <div
          ref={view}
          aria-hidden="true"
          lang={lang}
          onClick={() => input.current?.focus()}
          style={{ maxHeight: `calc(${LINE}em * 4)`, lineHeight: LINE }}
          className="relative cursor-text overflow-hidden text-xl sm:text-2xl"
        >
          <Characters text={text} state={state} />
        </div>
        <textarea
          ref={input}
          aria-label={t('input')}
          aria-describedby="typing-text"
          value=""
          rows={1}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onPaste={(event) => {
            event.preventDefault();
            setBlocked(true);
          }}
          onDrop={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key === 'Backspace') {
              event.preventDefault();
              press('\b');
            } else if (event.key === 'Enter') event.preventDefault();
          }}
          onChange={(event) => {
            const native = event.nativeEvent as InputEvent;
            if (native.inputType === 'deleteContentBackward') return press('\b');
            if (native.inputType === 'insertLineBreak') return;
            // Suggestions and swipe typing insert whole words; only single letters count.
            const typed = [...event.target.value];
            if (typed.length > 2) return setBlocked(true);
            setBlocked(false);
            typed.forEach(press);
          }}
          className="absolute inset-0 size-full resize-none opacity-0"
        />
      </div>
      <p id="typing-text" className="sr-only" lang={lang}>
        {text}
      </p>
      <p role="status" className="text-warning min-h-6 text-sm">
        {blocked && t('lettersOnly')}
      </p>
    </div>
  );
}
