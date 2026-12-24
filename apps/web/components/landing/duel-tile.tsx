'use client';
import { Check, X } from 'lucide-react';
import { useState } from 'react';

export interface DuelQuestion {
  word: string;
  options: string[];
  right: number;
}
interface Props {
  questions: DuelQuestion[];
  text: { title: string; about: string; ask: string; correct: string; wrong: string; next: string };
}

/** One question of a battle. */
export function DuelTile({ questions, text }: Props) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const question = questions[at % questions.length]!;
  return (
    <div className="tile poster-gold flex h-full flex-col justify-between gap-6">
      <div>
        <h3 className="text-2xl font-bold">{text.title}</h3>
        <p className="mt-1">{text.about}</p>
      </div>
      <p>
        <span className="block font-medium">{text.ask}</span>
        <span lang="en" className="block text-5xl font-bold tracking-[-0.045em]">
          {question.word}
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        {question.options.map((option, index) => {
          const [done, right] = [picked !== null, index === question.right];
          return (
            <button
              key={option}
              type="button"
              disabled={done}
              onClick={() => setPicked(index)}
              className={`rounded-control flex min-h-14 items-center justify-between gap-2 px-3 text-left font-semibold ${done && right ? 'bg-white text-black' : done && index === picked ? 'bg-black text-white' : 'bg-tile-deep'}`}
            >
              {option}
              {done && right && <Check className="size-5 shrink-0" aria-hidden="true" />}
              {done && index === picked && !right && <X className="size-5 shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p role="status" className="font-semibold">
          {picked !== null && (picked === question.right ? text.correct : text.wrong)}
        </p>
        {picked !== null && (
          <button
            type="button"
            className="btn btn-poster shrink-0 whitespace-nowrap"
            onClick={() => {
              setPicked(null);
              setAt(at + 1);
            }}
          >
            {text.next}
          </button>
        )}
      </div>
    </div>
  );
}
