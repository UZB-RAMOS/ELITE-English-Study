'use client';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

const SPEEDS = [0.75, 1, 1.25] as const;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The browser keeps the sound; this draws the controls that learners need: speed, replay and the text on demand. */
export function AudioPlayer({ src, transcript }: { src: string; transcript?: string }) {
  const t = useTranslations('practice');
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [position, setPosition] = useState({ at: 0, length: 0 });
  const [failed, setFailed] = useState(false);
  const measure = () => {
    const node = audio.current!;
    setPosition({ at: node.currentTime, length: Number.isFinite(node.duration) ? node.duration : 0 });
  };
  const play = () => {
    setFailed(false);
    audio.current!.playbackRate = speed;
    void audio.current!.play().catch(() => setFailed(true));
  };
  const restart = () => {
    audio.current!.currentTime = 0;
    play();
  };
  const change = (value: number) => {
    setSpeed(value);
    audio.current!.playbackRate = value;
  };
  return (
    <div className="space-y-3">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={measure}
        onLoadedMetadata={measure}
      />
      <div className="bg-surface-2 rounded-control flex flex-wrap items-center gap-2 p-2">
        <button
          type="button"
          aria-label={playing ? t('pause') : t('play')}
          onClick={() => (playing ? audio.current!.pause() : play())}
          className="btn btn-primary size-12 p-0!"
        >
          {playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
        </button>
        <button type="button" aria-label={t('replay')} title={t('replay')} onClick={restart} className="btn btn-secondary size-12 p-0!">
          <RotateCcw className="size-5" aria-hidden="true" />
        </button>
        <input
          type="range"
          min={0}
          max={position.length || 1}
          step={0.1}
          value={position.at}
          aria-label={t('position')}
          aria-valuetext={`${clock(position.at)} / ${clock(position.length)}`}
          onChange={(event) => {
            audio.current!.currentTime = Number(event.target.value);
            measure();
          }}
          className="accent-primary h-6 min-w-32 flex-1"
        />
        <span className="text-sm tabular-nums">
          {clock(position.at)} / {clock(position.length)}
        </span>
        <div role="group" aria-label={t('speed')} className="flex">
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={speed === value}
              onClick={() => change(value)}
              className="aria-pressed:bg-primary aria-pressed:text-primary-contrast rounded-control min-h-11 px-2.5 text-sm font-semibold tabular-nums"
            >
              {value}×
            </button>
          ))}
        </div>
      </div>
      <p role="alert" className="text-danger text-sm empty:hidden">
        {failed && t('audioError')}
      </p>
      {transcript && (
        <details className="bg-surface-2 rounded-control px-4">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">{t('transcript')}</summary>
          <p lang="en" className="pb-4 whitespace-pre-line">
            {transcript}
          </p>
        </details>
      )}
    </div>
  );
}
