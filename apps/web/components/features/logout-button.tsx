'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { callApi } from '@/lib/client-api';

export function LogoutButton() {
  const t = useTranslations('common');
  const router = useRouter();
  const signOut = async () => {
    await callApi('/api/auth/logout');
    // Pages that the service worker kept for offline use belong to this account only.
    if ('serviceWorker' in navigator) navigator.serviceWorker.controller?.postMessage('forget');
    router.replace('/login');
    router.refresh();
  };
  return (
    <button type="button" className="btn btn-secondary" onClick={signOut}>
      {t('signOut')}
    </button>
  );
}
