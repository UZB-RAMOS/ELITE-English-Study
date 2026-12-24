'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/ui/form-error';
import { Toggle } from '@/components/ui/toggle';
import { applyMotion } from '@/lib/apply-theme';
import { callApi, type ApiResult } from '@/lib/client-api';
import { NOTIFICATION_KINDS } from '@/lib/notification-text';

interface Preferences {
  reduceMotion: boolean;
  mascot: boolean;
  mutedTypes: string[];
}

export function PreferenceToggles(initial: Preferences) {
  const t = useTranslations();
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [result, setResult] = useState<ApiResult<null> | null>(null);
  const save = async (changes: Partial<Preferences>) => {
    const before = state;
    setState({ ...state, ...changes });
    if (changes.reduceMotion !== undefined) applyMotion(changes.reduceMotion);
    const response = await callApi('/api/me/preferences', changes, 'PATCH');
    setResult(response);
    if (response.ok) return router.refresh();
    setState(before);
    applyMotion(before.reduceMotion);
  };
  return (
    <>
      <section className="card divide-border divide-y">
        <Toggle label={t('settings.motion')} checked={state.reduceMotion} onChange={(reduceMotion) => save({ reduceMotion })} />
        <Toggle label={t('settings.mascot')} checked={state.mascot} onChange={(mascot) => save({ mascot })} />
      </section>
      <section className="card space-y-2">
        <h2 className="text-lg font-bold">{t('settings.channels')}</h2>
        <div className="divide-border divide-y">
          {NOTIFICATION_KINDS.map((type) => (
            <Toggle
              key={type}
              label={t(`notify.group.${type}`)}
              checked={!state.mutedTypes.includes(type)}
              onChange={(on) => save({ mutedTypes: on ? state.mutedTypes.filter((item) => item !== type) : [...state.mutedTypes, type] })}
            />
          ))}
        </div>
        <FormError result={result} />
      </section>
    </>
  );
}
