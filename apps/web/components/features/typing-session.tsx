'use client';
import type { RunReport, RunRequest } from '@voyage/db';
import type { Keystroke, TypingRules } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';
import { DictationBox } from './dictation-box';
import { TypingBox } from './typing-box';

export interface Ghost {
  wpm: number;
  timeline: [number, number][];
}
interface Run {
  token: string;
  text: string;
  seconds: number | null;
  audio: string | null;
  ghost: Ghost | null;
}
interface Props {
  request: RunRequest;
  start: string;
  rules?: TypingRules;
  speedometer?: boolean;
  lang?: string;
  /** Enter starts a run when no other control has the focus. */
  enterStarts?: boolean;
  countdown?: boolean;
  track?: (progress: number, ms: number, ghost: Ghost | null) => ReactNode;
  children?: ReactNode;
}

/** Start, type, report. Used by every mode. */
export function TypingSession({ request, start, rules = {}, speedometer, lang, enterStarts, countdown, track, children }: Props) {
  const t = useTranslations('typing');
  const router = useRouter();
  const [run, setRun] = useState<Run | null>(null);
  const [count, setCount] = useState(0);
  const [report, setReport] = useState<RunReport | null>(null);
  const [failed, setFailed] = useState<ApiResult<unknown> | null>(null);
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [clock, setClock] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLDivElement>(null);

  const begin = async () => {
    setPending(true);
    setReport(null);
    const response = await callApi<Run>('/api/typing/runs', request);
    setFailed(response);
    setPending(false);
    if (!response.ok) return;
    setProgress(0);
    setClock(0);
    setCount(countdown ? 3 : 0);
    setRun(response.data);
  };
  const finish = async (log: Keystroke[]) => {
    const token = run!.token;
    setPending(true);
    const response = await callApi<RunReport>('/api/typing/runs/finish', { token, log });
    setPending(false);
    setRun(null);
    setFailed(response);
    if (response.ok) {
      setReport(response.data);
      router.refresh();
    }
  };
  useEffect(() => {
    if (count === 0) return;
    const timer = setTimeout(() => setCount(count - 1), 1000);
    return () => clearTimeout(timer);
  }, [count]);
  const typing = run !== null && count === 0;
  useEffect(() => {
    if (!track || !typing) return;
    const from = performance.now();
    const timer = setInterval(() => setClock(performance.now() - from), 250);
    return () => clearInterval(timer);
  }, [track, typing]);
  useEffect(() => {
    if (report) result.current?.focus();
  }, [report]);
  useEffect(() => {
    if (!enterStarts || run || pending) return;
    const listen = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key === 'Enter' && (target === document.body || target === result.current)) button.current?.click();
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [enterStarts, run, pending]);

  if (run) {
    return (
      <div className="card space-y-4">
        {track?.(progress, clock, run.ghost)}
        {count > 0 ? (
          <p role="status" className="font-display text-primary py-8 text-center text-6xl font-extrabold">
            {count}
          </p>
        ) : run.audio ? (
          <DictationBox key={run.token} audio={run.audio} onFinish={finish} />
        ) : (
          <TypingBox
            key={run.token}
            text={run.text}
            seconds={run.seconds}
            rules={rules}
            speedometer={speedometer}
            lang={lang}
            onProgress={setProgress}
            onFinish={finish}
          />
        )}
        <button type="button" className="btn btn-secondary" onClick={() => setRun(null)}>
          {t('leave')}
        </button>
      </div>
    );
  }
  return (
    <div className="card space-y-4">
      {children}
      {report && (
        <div ref={result} tabIndex={-1} role="status" className="border-border rounded-control space-y-3 border p-4">
          <p className="text-lg font-bold">{report.flagged ? t('flagged') : !report.counted ? t('notCounted') : report.record ? t('record') : t('finished')}</p>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                [t('speed'), report.wpm],
                [t('raw'), report.rawWpm],
                [t('accuracy'), `${report.accuracy}%`],
                [t('consistency'), `${report.consistency}%`],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted text-sm">{label}</dt>
                <dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {report.text && (
            <p>
              <b>{t('dictationText')}</b> <span lang="en">{report.text}</span>
            </p>
          )}
          {report.xp + report.coins > 0 && (
            <p className="text-lg font-bold">{report.coins > 0 ? t('rewardCoins', { xp: report.xp, coins: report.coins }) : t('reward', { xp: report.xp })}</p>
          )}
        </div>
      )}
      <FormError result={failed} />
      <button ref={button} type="button" className="btn btn-primary" disabled={pending} onClick={begin}>
        {report ? t('again') : start}
      </button>
      {enterStarts && <p className="text-muted text-sm max-md:hidden">{t('enterHint')}</p>}
    </div>
  );
}
