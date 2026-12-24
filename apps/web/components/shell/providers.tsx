'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { dismissToast, toastStore, type Toast } from '@/lib/toast';

const NONE: Toast[] = [];
function Toaster() {
  const t = useTranslations('common');
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.read, () => NONE);
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 md:bottom-6"
    >
      {toasts.map(({ id, text, kind }) => (
        <div
          key={id}
          className="bg-surface border-border-strong rounded-control shadow-card pointer-events-auto flex w-full max-w-sm items-center gap-3 border py-1 pr-1 pl-3"
        >
          {kind === 'good' ? (
            <CircleCheck className="text-success size-5 shrink-0" aria-hidden="true" />
          ) : (
            <CircleAlert className="text-danger size-5 shrink-0" aria-hidden="true" />
          )}
          <p className="min-w-0 flex-1 py-2 text-sm font-medium">{text}</p>
          <button type="button" aria-label={t('close')} onClick={() => dismissToast(id)} className="grid size-11 shrink-0 place-items-center">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false } } }));
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
