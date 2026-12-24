'use client';
import type { Keystroke, RaceView } from '@voyage/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useCountdown, useRealtime } from '@/lib/realtime';
import { TypingBox } from './typing-box';

const SEND_EVERY = 300;
const PACK = 60;
/** Race with real students. Keystrokes are streamed; positions and speed come back from the server. */
export function LiveRace({ url, me }: { url: string; me: string }) {
  const t = useTranslations('typing');
  const [race, setRace] = useState<{ view: RaceView; key: number } | null>(null);
  const [nobody, setNobody] = useState(false);
  const { state, send, retry } = useRealtime(url, (message) => {
    if (message.t === 'race') setRace(message.race && { view: message.race, key: performance.now() });
    if (message.t === 'race.timeout') setNobody(true);
  });
  const keys = useRef<Keystroke[]>([]);
  const view = race?.view;
  const running = view?.phase === 'RUNNING';
  const left = useCountdown(view?.leftMs ?? null, view?.phase);
  const flush = () => {
    while (keys.current.length) send({ t: 'race.keys', keys: keys.current.splice(0, PACK).map(([delta, key]) => [delta, key]) });
  };
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      while (keys.current.length) send({ t: 'race.keys', keys: keys.current.splice(0, PACK).map(([delta, key]) => [delta, key]) });
    }, SEND_EVERY);
    return () => clearInterval(timer);
  }, [running, send]);
  const start = () => {
    setNobody(false);
    keys.current = [];
    send({ t: 'race.queue' });
  };
  if (state === 'elsewhere' || state === 'stopped')
    return (
      <div className="space-y-3">
        <p role="alert">{t('liveElsewhere')}</p>
        <button type="button" className="btn btn-primary" onClick={retry}>
          {t('liveHere')}
        </button>
      </div>
    );
  const mine = view?.racers.find((racer) => racer.id === me);
  return (
    <div className="space-y-4">
      {state !== 'open' && (
        <p role="status" className="text-warning font-medium">
          {t('liveConnecting')}
        </p>
      )}
      {view && (
        <ul className="space-y-2">
          {view.racers.map((racer) => (
            <li key={racer.id} className={`space-y-1 ${racer.left ? 'opacity-70' : ''}`}>
              <p className="flex justify-between text-sm font-medium">
                <span>{racer.id === me ? t('you') : racer.name}</span>
                <span className="tabular-nums">
                  {racer.place ? t('livePlace', { place: racer.place, wpm: racer.wpm ?? 0 }) : `${Math.round(racer.share * 100)}%`}
                </span>
              </p>
              <div className="bg-surface-2 h-6 overflow-hidden rounded-full">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${racer.id === me ? 'bg-primary' : 'bg-accent'}`}
                  style={{ width: `${Math.max(4, racer.share * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {view?.phase === 'WAITING' && (
        <p role="status" className="text-lg font-bold tabular-nums">
          {t('liveWaiting', { count: Math.ceil(left / 1000) })}
        </p>
      )}
      {view?.phase === 'COUNTDOWN' && (
        <p role="status" className="font-display text-primary py-6 text-center text-6xl font-extrabold">
          {Math.max(1, Math.min(3, Math.ceil(left / 1000)))}
        </p>
      )}
      {running && view.text && mine?.wpm === null && (
        <TypingBox text={view.text} seconds={null} rules={{}} onKey={(stroke) => keys.current.push(stroke)} onFinish={flush} />
      )}
      {nobody && <p role="status">{t('liveNobody')}</p>}
      {mine && mine.wpm !== null && !mine.place && <p className="text-warning">{t('flagged')}</p>}
      {!view || view.phase === 'DONE' ? (
        <button type="button" className="btn btn-primary" disabled={state !== 'open'} onClick={start}>
          {view ? t('again') : t('liveFind')}
        </button>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={() => send({ t: 'race.leave' })}>
          {t('leave')}
        </button>
      )}
    </div>
  );
}
