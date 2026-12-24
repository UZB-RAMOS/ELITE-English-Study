'use client';
import { economyConfig } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { POST } from '@/app/api/practice/speaking/route';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { toast } from '@/lib/toast';
import { uploadFile } from '@/lib/upload';
import { useRequest } from '@/lib/use-request';
import { Recorder, type Voice } from './recorder';

export function SpeakingForm({ slug, seconds }: { slug: string; seconds: number }) {
  const t = useTranslations('practice');
  const router = useRouter();
  const [voice, setVoice] = useState<Voice | null>(null);
  const [consent, setConsent] = useState(false);
  const [round, setRound] = useState(0);
  const { pending, result, run } = useRequest<{ xp: number; coins: number }>();
  const send = async () => {
    if (!voice) return;
    const answer = await run(async () => {
      const uploaded = await uploadFile(voice.blob, 'audio');
      if (!uploaded.ok) return uploaded;
      return callRoute<typeof POST>('/api/practice/speaking', { slug, fileKey: uploaded.data.key, seconds: voice.seconds, consent });
    });
    if (!answer.ok) return;
    setVoice(null);
    setRound(round + 1);
    if (answer.data.xp) toast(t('reward', { xp: answer.data.xp }));
    router.refresh();
  };
  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="accent-primary mt-1 size-5 shrink-0" />
        <span className="text-sm">{t('consent', { days: economyConfig.recordings.keepDays })}</span>
      </label>
      <Recorder key={round} maxSeconds={Math.min(seconds, economyConfig.recordings.maxSeconds)} disabled={!consent || pending} onChange={setVoice} />
      <FormError result={result} />
      {voice && (
        <button type="button" className="btn btn-primary" disabled={pending || !consent} onClick={() => void send()}>
          {t('sendVoice')}
        </button>
      )}
    </div>
  );
}
