'use client';
import { WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

const subscribe = (notify: () => void) => {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
};

export function OfflineBanner() {
  const t = useTranslations('common');
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return (
    <div
      role="status"
      className="bg-warning text-bg sticky top-0 z-30 flex items-center justify-center gap-2 px-4 py-2 text-center text-sm font-semibold empty:hidden"
    >
      {!online && (
        <>
          <WifiOff className="size-4" aria-hidden="true" />
          {t('offline')}
        </>
      )}
    </div>
  );
}
