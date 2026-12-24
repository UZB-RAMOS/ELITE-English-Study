'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { POST } from '@/app/api/practice/writing/hint/route';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

export function HintButton({ id }: { id: string }) {
  const t = useTranslations('practice');
  const router = useRouter();
  const { pending, result, run } = useRequest<{ hint: string; demo: boolean }>();
  const ask = async () => {
    if ((await run(() => callRoute<typeof POST>('/api/practice/writing/hint', { id }))).ok) router.refresh();
  };
  return (
    <div className="space-y-1">
      <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => void ask()}>
        {t('hint')}
      </button>
      <FormError result={result} />
    </div>
  );
}
