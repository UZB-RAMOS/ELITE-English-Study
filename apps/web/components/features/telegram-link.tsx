'use client';
import { Send, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';

/** Asks for a one-time deep link, then shows it. Coming back from Telegram refreshes the page, so the new state appears by itself. */
export function TelegramLink() {
  const t = useTranslations('telegram');
  const router = useRouter();
  const [result, setResult] = useState<ApiResult<{ url: string }> | null>(null);
  const [pending, setPending] = useState(false);
  const url = result?.ok ? result.data.url : null;
  useEffect(() => {
    if (!url) return;
    const back = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('focus', back);
    };
  }, [url, router]);
  const ask = async () => {
    setPending(true);
    setResult(await callApi<{ url: string }>('/api/me/telegram'));
    setPending(false);
  };
  if (url) {
    return (
      <div className="space-y-1">
        <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <Send className="size-5" aria-hidden="true" />
          {t('open')}
        </a>
        <p className="text-muted text-sm" role="status">
          {t('openHint')}
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <button type="button" className="btn btn-primary" disabled={pending} onClick={ask}>
        {t('link')}
      </button>
      <FormError result={result} />
    </div>
  );
}

const KEY = 'telegram-banner';
const subscribe = (notify: () => void) => {
  window.addEventListener(KEY, notify);
  return () => window.removeEventListener(KEY, notify);
};
/** Shown on the dashboard until the account is linked or the student closes it on this device. */
export function TelegramBanner() {
  const t = useTranslations();
  const hidden = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) === 'closed',
    () => true,
  );
  if (hidden) return null;
  const close = () => {
    localStorage.setItem(KEY, 'closed');
    window.dispatchEvent(new Event(KEY));
  };
  return (
    <aside aria-label="Telegram" className="card flex flex-wrap items-center gap-3">
      <p className="min-w-0 flex-1 basis-56 font-semibold">{t('telegram.banner')}</p>
      <TelegramLink />
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={close}
        className="hover:bg-surface-2 rounded-control grid size-11 shrink-0 place-items-center"
      >
        <X className="size-5" aria-hidden="true" />
      </button>
    </aside>
  );
}
