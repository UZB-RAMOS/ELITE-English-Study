'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';

const STATES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const;
type State = (typeof STATES)[number];
export interface Pupil {
  id: string;
  name: string;
  state: State | null;
  coin: number;
  /** The student pressed "I am here", a teacher has not confirmed it yet. */
  checkedIn: boolean;
}
/** Every tap is saved at once, so a lost connection loses one mark at most. */
export function AttendanceForm({ sessionId, pupils, locked }: { sessionId: string; pupils: Pupil[]; locked: boolean }) {
  const t = useTranslations();
  const [rows, setRows] = useState(pupils);
  const [result, setResult] = useState<ApiResult<unknown> | null>(null);
  const [busy, setBusy] = useState(false);
  const mark = async (targets: Pupil[], state: State) => {
    setBusy(true);
    for (const pupil of targets) {
      const response = await callApi<{ coin: number }>(`/api/admin/attendance/${sessionId}`, { userId: pupil.id, state });
      setResult(response);
      if (!response.ok) break;
      setRows((now) => now.map((row) => (row.id === pupil.id ? { ...row, state, coin: response.data.coin, checkedIn: false } : row)));
    }
    setBusy(false);
  };
  const open = rows.filter((row) => row.state === null || row.checkedIn);
  return (
    <div className="card space-y-4">
      {locked && <p className="text-warning">{t('admin.attendanceLocked')}</p>}
      {!locked && open.length > 0 && (
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => mark(open, 'PRESENT')}>
          {t('admin.allPresent', { count: open.length })}
        </button>
      )}
      <FormError result={result} />
      <ul className="divide-border divide-y">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>
              <span className="block font-medium">{row.name}</span>
              <span className="text-muted block text-sm">
                {row.checkedIn ? t('admin.checkedIn') : row.state === 'PRESENT' && row.coin > 0 ? t('admin.coinGiven', { count: row.coin }) : ''}
              </span>
            </span>
            <span role="group" aria-label={row.name} className="flex flex-wrap gap-1">
              {STATES.map((state) => (
                <button
                  key={state}
                  type="button"
                  disabled={busy || locked}
                  aria-pressed={row.state === state && !row.checkedIn}
                  onClick={() => mark([row], state)}
                  className="btn btn-secondary aria-pressed:bg-primary aria-pressed:text-primary-contrast px-3! text-sm"
                >
                  {t(`attendance.state.${state}`)}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
