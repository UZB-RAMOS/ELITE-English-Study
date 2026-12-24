'use client';
import { dayKey } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import type { POST } from '@/app/api/extra-classes/route';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

export function ExtraClassForm({ tomorrow }: { tomorrow: string }) {
  const t = useTranslations('extraClass');
  const router = useRouter();
  const { pending, result, run } = useRequest<{ id: string }>();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    // The field has no time zone; the school lives by the clock of Tashkent.
    const startsAt = new Date(`${String(data.get('date'))}:00+05:00`);
    const answer = await run(() => callRoute<typeof POST>('/api/extra-classes', { topic: String(data.get('topic')), startsAt }));
    if (!answer.ok) return;
    form.reset();
    router.refresh();
  };
  return (
    <form onSubmit={submit} className="card space-y-4">
      <p>{t('text')}</p>
      <div className="space-y-1">
        <label htmlFor="extra-topic" className="text-sm font-medium">
          {t('topic')}
        </label>
        <input id="extra-topic" name="topic" required minLength={3} maxLength={200} className="field" />
      </div>
      <div className="space-y-1">
        <label htmlFor="extra-date" className="text-sm font-medium">
          {t('date')}
        </label>
        <input id="extra-date" name="date" type="datetime-local" required min={`${tomorrow || dayKey(new Date())}T08:00`} className="field" />
      </div>
      <FormError result={result} />
      <p role="status" className="text-success font-medium empty:hidden">
        {result?.ok && t('sent')}
      </p>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t('send')}
      </button>
    </form>
  );
}
