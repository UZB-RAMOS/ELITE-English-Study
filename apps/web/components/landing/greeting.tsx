'use client';
import { Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { ModelView } from '@/components/three/model';

const WORDS = ['HELLO', 'SPEAK', 'LISTEN', 'READ', 'LEARN'];
const [SECONDS, LONGEST] = [5, 14];
/** Letters, a space, a hyphen and the apostrophe of oʻ and gʻ. */
const clean = (text: string) =>
  text
    .replace(/[^\p{L}\s'’‘ʻʼ`-]/gu, '')
    .replace(/\s+/g, ' ')
    .trimStart()
    .slice(0, LONGEST);

/**
 * The first screen in 3D: words fly out of a book, and so does the name that the visitor writes. The name stays in the page.
 * On a phone the parts join the column of the page, so the headline stands between the model and the field.
 */
export function Greeting({ className }: { className: string }) {
  const t = useTranslations('landing');
  const [turn, setTurn] = useState(1);
  const [seen, setSeen] = useState(false);
  const [typed, setTyped] = useState('');
  const [name, setName] = useState('');
  const [cheer, setCheer] = useState(0);
  // The letters start to fly when the visitor stops typing for a moment.
  useEffect(() => {
    const timer = setTimeout(() => setName(typed.trim()), typed ? 420 : 0);
    return () => clearTimeout(timer);
  }, [typed]);
  useEffect(() => {
    const calm = document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (name || !seen || calm) return;
    const timer = setInterval(() => !document.hidden && setTurn((now) => now + 1), SECONDS * 1000);
    return () => clearInterval(timer);
  }, [name, seen]);
  const hello = `Hello, ${name}! Nice to meet you.`;
  const speak = () => {
    setCheer((now) => now + 1);
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const voice = new SpeechSynthesisUtterance(hello);
    voice.lang = 'en-GB';
    voice.rate = 0.9;
    speechSynthesis.speak(voice);
  };
  return (
    <div className={`max-md:contents md:flex md:min-w-0 md:flex-col md:gap-4 ${className}`}>
      <ModelView
        scene="book"
        index={turn}
        words={WORDS}
        word={name || undefined}
        cheer={cheer}
        label={t('book')}
        picture="/brand/book.webp"
        first
        onSeen={setSeen}
        className="relative h-[31svh] min-h-48 w-full max-md:order-first md:h-[42svh] lg:h-auto lg:flex-1"
      />
      <form
        className="w-full self-center max-md:order-3 md:max-w-xl"
        onSubmit={(event) => {
          event.preventDefault();
          if (name) speak();
        }}
      >
        <label htmlFor="visitor-name" className="block font-medium">
          {t('name.label')}
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="visitor-name"
            value={typed}
            onChange={(event) => setTyped(clean(event.target.value))}
            placeholder={t('name.example')}
            maxLength={LONGEST}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-describedby="visitor-note"
            className="border-border-strong bg-tile-deep rounded-control placeholder:text-muted min-h-14 w-full min-w-0 border-2 px-4 text-xl font-semibold placeholder:font-medium"
          />
          {name && (
            <button type="submit" className="btn btn-poster animate-tile min-h-14 shrink-0" aria-label={t('listen')} title={t('listen')}>
              <Volume2 className="size-6" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="mt-2 min-h-12" aria-live="polite">
          {name ? (
            <>
              <p lang="en" className="text-lg font-bold break-words">
                {hello}
              </p>
              <p>{t('name.meaning', { name })}</p>
            </>
          ) : (
            <p id="visitor-note">{t('name.note')}</p>
          )}
        </div>
      </form>
    </div>
  );
}
