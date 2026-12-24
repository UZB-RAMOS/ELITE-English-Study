'use client';
import { Volume2, VolumeX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { playTone, setSound, soundOn } from '@/lib/sound';

const listeners = new Set<() => void>();
const watchSound = (run: () => void) => {
  listeners.add(run);
  return () => {
    listeners.delete(run);
  };
};
export function SoundToggle() {
  const t = useTranslations('battle');
  const on = useSyncExternalStore(watchSound, soundOn, () => false);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t('sound')}
      onClick={() => {
        setSound(!on);
        listeners.forEach((run) => run());
        playTone('start');
      }}
      className="btn btn-secondary px-3!"
    >
      {on ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-5" aria-hidden="true" />}
    </button>
  );
}
