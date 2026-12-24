'use client';
import { countWords } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { POST } from '@/app/api/practice/writing/route';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { toast } from '@/lib/toast';
import { useRequest } from '@/lib/use-request';

export function WritingForm({ slug, min, max, text: saved }: { slug: string; min: number; max: number; text: string }) {
  const t = useTranslations('practice');
  const router = useRouter();
  const [text, setText] = useState(saved);
  const { pending, result, run } = useRequest<{ id: string; xp: number; coins: number }>();
  const count = countWords(text);
  const fits = count >= min && count <= max;
  const send = async () => {
    const answer = await run(() => callRoute<typeof POST>('/api/practice/writing', { slug, text }));
    if (!answer.ok) return;
    const { coins, xp } = answer.data;
    if (coins) toast(t('reward', { coins, xp }));
    router.refresh();
  };
  return (
    <div className="space-y-3">
      <label htmlFor={`text-${slug}`} className="text-sm font-medium">
        {t('yourText')}
      </label>
      <textarea
        id={`text-${slug}`}
        lang="en"
        rows={10}
        maxLength={10_000}
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-describedby={`count-${slug}`}
        className="field py-3 leading-relaxed"
      />
      <p id={`count-${slug}`} className={`text-sm tabular-nums ${fits ? 'text-success' : 'text-muted'}`}>
        {t('words', { count, min, max })}
      </p>
      <FormError result={result} />
      <p role="status" className="text-success font-medium empty:hidden">
        {result?.ok && t('textSent')}
      </p>
      <button type="button" className="btn btn-primary" disabled={pending || !fits} onClick={() => void send()}>
        {t('sendText')}
      </button>
    </div>
  );
}
