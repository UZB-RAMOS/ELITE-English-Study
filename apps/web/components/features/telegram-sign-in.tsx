'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';

export function TelegramSignIn() {
  const t = useTranslations('telegram');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ApiResult<{ home: string }> | null>(null);
  const enter = async () => {
    setPending(true);
    const response = await callApi<{ home: string }>('/api/auth/telegram', { token: window.location.hash.slice(1) });
    if (response.ok) {
      router.replace(response.data.home);
      router.refresh();
      return;
    }
    setResult(response);
    setPending(false);
  };
  return (
    <div className="space-y-4">
      <p>{t('signInText')}</p>
      <FormError result={result} />
      <button type="button" className="btn btn-primary w-full" disabled={pending} onClick={enter}>
        {t('enter')}
      </button>
      <Link href="/login" className="text-accent inline-flex min-h-11 items-center font-medium">
        {t('usePassword')}
      </Link>
    </div>
  );
}
