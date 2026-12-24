'use client';
import { useTranslations } from 'next-intl';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
/** New keys of each course lesson, in the order of the course texts. */
const NEW_KEYS = ['fjdk', 'sla', 'gh', 'tyru', 'eiwopq', 'zxcvbnm', ''];
/** Finger of every key: 0 is the little finger of the left hand, 7 the little finger of the right hand. */
const FINGER: Record<string, number> = Object.fromEntries(
  ['qaz', 'wsx', 'edc', 'rfvtgb', 'yhnujm', 'ik', 'ol', 'p'].flatMap((keys, finger) => [...keys].map((key) => [key, finger])),
);
const ZONE = ['bg-danger/25', 'bg-warning/25', 'bg-success/25', 'bg-accent/25', 'bg-primary/25', 'bg-success/25', 'bg-warning/25', 'bg-danger/25'];

export function KeyboardMap({ lesson }: { lesson: number }) {
  const t = useTranslations('typing');
  const fresh = NEW_KEYS[lesson - 1] || ROWS.join('');
  return (
    <figure className="card space-y-3">
      <div aria-hidden="true" className="space-y-1.5">
        {ROWS.map((row, index) => (
          <div key={row} className="flex justify-center gap-1 sm:gap-1.5" style={{ paddingInlineEnd: `${index * 3}%` }}>
            {[...row].map((key) => (
              <kbd
                key={key}
                className={`rounded-control grid h-10 w-7 place-items-center border-2 font-mono font-bold sm:w-10 ${ZONE[FINGER[key]!]} ${fresh.includes(key) ? 'border-text' : 'text-muted border-transparent'}`}
              >
                {key}
              </kbd>
            ))}
          </div>
        ))}
      </div>
      <figcaption className="text-muted text-sm">{t('zones')}</figcaption>
    </figure>
  );
}
