'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { startTransition, useEffect, type ReactNode } from 'react';
import { rememberError } from '@/lib/browser-state';

export interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}
/** One failed page: says so, and tries again with fresh data from the server. */
export function ErrorCard({ error, reset, children }: ErrorProps & { children?: ReactNode }) {
  const t = useTranslations('common');
  const router = useRouter();
  useEffect(() => rememberError(`${error.message} ${error.digest ?? ''}`.trim()), [error]);
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  return (
    <div className="card mx-auto max-w-md space-y-4" role="alert">
      {/* eslint-disable-next-line @next/next/no-img-element -- the picture is already small */}
      <img src="/empty/500.webp" alt="" loading="lazy" width={320} height={240} className="h-auto w-52 max-w-full" />
      <h1 className="text-xl font-bold">{t('error')}</h1>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={retry}>
          {t('retry')}
        </button>
        {children}
      </div>
    </div>
  );
}
