'use client';
import { Volume2 } from 'lucide-react';
import { useState } from 'react';

export interface LandingWord {
  lemma: string;
  ipa: string;
  meaning: string;
  example: string;
  audio: string | null;
}
interface Props {
  words: LandingWord[];
  text: { title: string; about: string; show: string; next: string; listen: string };
}

/** A real flashcard: the whole tile turns over in space. */
export function FlipTile({ words, text }: Props) {
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const word = words[at % words.length]!;
  const next = () => {
    setOpen(false);
    // The new word is written while the card shows its edge.
    setTimeout(() => setAt((now) => now + 1), 220);
  };
  const face = 'flip-face tile flex flex-col justify-between gap-4';
  return (
    <div className="flip h-full min-h-[24rem]" data-open={open || undefined}>
      <div className={`${face} poster-cream`} inert={open}>
        <div>
          <h3 className="text-2xl font-bold">{text.title}</h3>
          <p className="mt-1 max-w-sm">{text.about}</p>
        </div>
        <div>
          <p lang="en" className="text-6xl font-bold tracking-[-0.05em] sm:text-7xl xl:text-8xl">
            {word.lemma}
          </p>
          <p className="mt-2 text-lg">/{word.ipa}/</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-poster" onClick={() => setOpen(true)}>
            {text.show}
          </button>
          {word.audio && (
            <button type="button" className="btn bg-tile-deep" onClick={() => void new Audio(word.audio!).play()}>
              <Volume2 className="size-5" aria-hidden="true" />
              {text.listen}
            </button>
          )}
        </div>
      </div>
      <div className={`${face} flip-back`} inert={!open}>
        <p lang="en" className="text-2xl font-bold">
          {word.lemma}
        </p>
        <div aria-live="polite">
          <p className="text-5xl font-bold tracking-[-0.045em] sm:text-6xl">{word.meaning}</p>
          <p lang="en" className="mt-4 text-lg">
            {word.example}
          </p>
        </div>
        <button type="button" className="btn btn-primary self-start" onClick={next}>
          {text.next}
        </button>
      </div>
    </div>
  );
}
