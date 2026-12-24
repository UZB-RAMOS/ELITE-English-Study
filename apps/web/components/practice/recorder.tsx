'use client';
import { Mic, Square } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRecorder, type Voice } from '@/lib/use-recorder';

export type { Voice };
/** The recorder of the forms: record, stop and hear the answer before it is sent. */
export function Recorder({ maxSeconds, disabled, onChange }: { maxSeconds: number; disabled?: boolean; onChange: (voice: Voice | null) => void }) {
  const t = useTranslations('practice');
  const { seconds, url, problem, start, stop } = useRecorder({ maxSeconds, onVoice: onChange });
  return (
    <div className="space-y-3">
      {seconds === null ? (
        <button type="button" className="btn btn-secondary" disabled={disabled} onClick={() => void start()}>
          <Mic className="size-5" aria-hidden="true" />
          {url ? t('redo') : t('record')}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary" onClick={stop}>
            <Square className="size-5" aria-hidden="true" />
            {t('stop')}
          </button>
          <p role="timer" className="text-danger font-semibold tabular-nums">
            {t('recording', { seconds, max: maxSeconds })}
          </p>
        </div>
      )}
      {url && (
        <div className="space-y-1">
          <p className="text-sm font-medium">{t('listenBack')}</p>
          <audio src={url} controls className="w-full" />
        </div>
      )}
      <p role="alert" className="text-danger text-sm empty:hidden">
        {problem && t(problem)}
      </p>
    </div>
  );
}
