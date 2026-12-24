'use client';
import { useTranslations } from 'next-intl';
import { RequestFailed } from '@/lib/client-api';

/** Loading and failure of a list that the browser asked for. Both keep the height of the list, so nothing jumps. */
export function QueryState({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  const t = useTranslations();
  if (!error)
    return (
      <div role="status" aria-label={t('common.loading')} className="animate-pulse space-y-3 py-2">
        {[1, 2, 3].map((row) => (
          <div key={row} className="bg-surface-2 rounded-control h-11" />
        ))}
      </div>
    );
  return (
    <div role="alert" className="space-y-3 py-2">
      <p>{error instanceof RequestFailed ? t(`errors.${error.failure.code}`) : t('common.error')}</p>
      <button type="button" className="btn btn-secondary" onClick={onRetry}>
        {t('common.retry')}
      </button>
    </div>
  );
}
