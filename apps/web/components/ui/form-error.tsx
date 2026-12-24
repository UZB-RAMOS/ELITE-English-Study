'use client';
import { useTranslations } from 'next-intl';
import type { ApiResult } from '@/lib/client-api';

/** One place for failed requests. Stays mounted so screen readers announce the change. */
export function FormError({ result }: { result: ApiResult<unknown> | null }) {
  const t = useTranslations('errors');
  return (
    <p role="alert" className="text-danger text-sm empty:hidden">
      {result && !result.ok && t(result.code)}
    </p>
  );
}
