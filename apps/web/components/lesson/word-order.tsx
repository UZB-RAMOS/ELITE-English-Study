'use client';

interface Props {
  words: readonly string[];
  /** The sentence built so far, its words parted by spaces. */
  value: string;
  onChange: (sentence: string) => void;
  text: { built: string; pool: string };
  disabled?: boolean;
  /** Large letters for the front page. */
  large?: boolean;
}

/** Words that the student taps into a sentence. A tap on a word of the sentence puts it back; its place among the others stays free. */
export function WordOrder({ words, value, onChange, text, disabled, large }: Props) {
  // Two equal words are interchangeable, so the text alone tells which ones are used.
  const used: number[] = [];
  for (const word of value.split(' ').filter(Boolean)) used.push(words.findIndex((item, index) => item === word && !used.includes(index)));
  const say = (list: number[]) => onChange(list.map((index) => words[index]).join(' '));
  const chip = `rounded-control inline-flex min-h-12 items-center border-2 px-4 font-semibold ${large ? 'text-xl sm:min-h-14 sm:text-2xl' : 'text-lg'}`;
  return (
    <div className="space-y-4 [--ground:var(--surface)] [[class*=poster-]_&]:[--ground:var(--tile)]" lang="en">
      <ul
        aria-label={text.built}
        className={`border-border-strong flex flex-wrap content-start gap-2 border-b-2 pb-3 ${large ? 'min-h-32 sm:min-h-36' : 'min-h-16'}`}
      >
        {used.map((index, place) => (
          <li key={index}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => say(used.toSpliced(place, 1))}
              className={`${chip} animate-tile bg-(--text) border-transparent text-(--ground)`}
            >
              {words[index]}
            </button>
          </li>
        ))}
      </ul>
      <ul aria-label={text.pool} className="flex flex-wrap gap-2">
        {words.map((word, index) => (
          <li key={index}>
            <button
              type="button"
              disabled={disabled || used.includes(index)}
              onClick={() => say([...used, index])}
              className={`${chip} border-border-strong bg-surface-2 disabled:border-dashed disabled:bg-transparent disabled:text-transparent`}
            >
              {word}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
