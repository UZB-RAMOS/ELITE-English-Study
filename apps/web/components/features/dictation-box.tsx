'use client';
import { normalizeUz, type Keystroke } from '@voyage/shared';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { AudioPlayer } from '@/components/practice/audio-player';

/** The text of a dictation is not sent to the browser. This box records the keys; the server compares them with the text. */
export function DictationBox({ audio, onFinish }: { audio: string; onFinish: (log: Keystroke[]) => void }) {
  const t = useTranslations('typing');
  const [typed, setTyped] = useState('');
  const [blocked, setBlocked] = useState(false);
  const log = useRef<Keystroke[]>([]);
  const last = useRef(0);
  const record = (key: string) => {
    const now = performance.now();
    log.current.push([last.current ? Math.round(now - last.current) : 0, key]);
    last.current = now;
  };
  const add = (text: string) => {
    let value = typed;
    for (const letter of text) {
      // A space ends the word, so a second one would mean nothing.
      if (letter === ' ' && (!value || value.endsWith(' '))) continue;
      record(letter);
      value += letter;
    }
    setTyped(value);
  };
  const remove = () => {
    if (!typed || typed.endsWith(' ')) return;
    record('\b');
    setTyped(typed.slice(0, -1));
  };
  return (
    <div className="space-y-4">
      <AudioPlayer src={audio} />
      <label className="grid gap-1 font-medium">
        {t('dictationField')}
        <textarea
          lang="en"
          rows={4}
          className="field text-lg"
          value={typed}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onPaste={(event) => {
            event.preventDefault();
            setBlocked(true);
          }}
          onDrop={(event) => event.preventDefault()}
          onChange={(event) => {
            const value = normalizeUz(event.target.value).replaceAll('\n', ' ');
            if (value.length < typed.length) return remove();
            // Only the end of the text can change: the same rule as in the other word modes.
            const added = value.startsWith(typed) ? value.slice(typed.length) : '';
            if (!added || added.length > 2) return setBlocked(true);
            setBlocked(false);
            add(added);
          }}
        />
      </label>
      <p role="status" className="text-warning min-h-6 text-sm">
        {blocked && t('lettersOnly')}
      </p>
      <button type="button" className="btn btn-primary" disabled={!typed.trim()} onClick={() => onFinish(log.current)}>
        {t('dictationCheck')}
      </button>
    </div>
  );
}
