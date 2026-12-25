'use client';
import { isComplete, metricsOf, pressKey, startTyping } from '@voyage/shared';
import { useRef, useState } from 'react';

interface Props {
  lines: string[];
  text: {
    title: string;
    about: string;
    field: string;
    speed: string;
    accuracy: string;
    again: string;
    /** With `{wpm}` in place of the number. */ wpm: string;
  };
}

/** The typing engine of the site on one line. The numbers are the reader's own. */
export function TypeTile({ lines, text }: Props) {
  const [round, setRound] = useState(0);
  const line = lines[round % lines.length]!;
  const [state, setState] = useState(() => startTyping(line));
  const [result, setResult] = useState<{ wpm: number; accuracy: number } | null>(null);
  const begin = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const typed = state.cells.join('');

  const change = (value: string) => {
    if (result) return;
    begin.current ||= performance.now();
    let next = state;
    for (let left = typed.length; left > value.length; left -= 1) next = pressKey(next, '\b');
    for (const key of value.slice(typed.length)) next = pressKey(next, key);
    setState(next);
    if (!isComplete(next)) return;
    const { wpm, accuracy } = metricsOf(next, [], performance.now() - begin.current);
    setResult({ wpm: Math.round(wpm), accuracy: Math.round(accuracy) });
  };
  const again = () => {
    begin.current = 0;
    setResult(null);
    setRound(round + 1);
    setState(startTyping(lines[(round + 1) % lines.length]!));
    input.current?.focus();
  };
  return (
    <div className="tile poster-ink flex h-full min-h-[24rem] flex-col justify-between gap-6">
      <div>
        <h3 className="text-2xl font-bold">{text.title}</h3>
        <p className="mt-1 max-w-md">{text.about}</p>
      </div>
      <label className="relative block cursor-text">
        <span className="sr-only">{text.field}</span>
        <span lang="en" className="block text-4xl leading-[1.12] font-bold tracking-[-0.04em] sm:text-5xl xl:text-6xl">
          {state.target.map((char, index) => {
            const cell = state.cells[index];
            const wrong = cell !== undefined && cell !== char;
            const tone = cell === undefined ? 'text-white/55' : wrong ? 'bg-sun text-sun-contrast' : 'text-white';
            return (
              <span key={index} className={`${tone} ${index === state.cells.length && !result ? 'shadow-[-3px_0_0_0_var(--tile-accent)]' : ''}`}>
                {char}
              </span>
            );
          })}
        </span>
        <input
          ref={input}
          value={typed}
          onChange={(event) => change(event.target.value)}
          readOnly={result !== null}
          maxLength={line.length}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="absolute inset-0 size-full cursor-text rounded-control bg-transparent text-base text-transparent caret-transparent"
        />
      </label>
      <div className="flex min-h-14 flex-wrap items-end justify-between gap-4" aria-live="polite">
        {result && (
          <>
            <dl className="flex gap-8">
              {(
                [
                  [text.speed, text.wpm.replace('{wpm}', String(result.wpm))],
                  [text.accuracy, `${result.accuracy}%`],
                ] as const
              ).map(([name, value]) => (
                <div key={name} className="flex flex-col-reverse">
                  <dt>{name}</dt>
                  <dd className="text-4xl font-bold tracking-[-0.04em] tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <button type="button" className="btn btn-poster" onClick={again}>
              {text.again}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
