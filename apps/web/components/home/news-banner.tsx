'use client';
import { Megaphone, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/** Closing it stores the id of this very text, so the next announcement appears again. */
export function NewsBanner({ id, text, link }: { id: string; text: string; link: string | null }) {
  const t = useTranslations();
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  const close = () => {
    document.cookie = `news=${id}; path=/; max-age=31536000; samesite=lax`;
    setClosed(true);
  };
  return (
    <aside aria-label={t('home.news')} className="bg-primary text-primary-contrast rounded-card flex items-center gap-3 py-1 pr-1 pl-4">
      <Megaphone className="size-5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 py-2 font-medium">
        {text}{' '}
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center font-bold underline">
            {t('telegram.channel')}
          </a>
        )}
      </p>
      <button type="button" aria-label={t('common.close')} onClick={close} className="grid size-11 shrink-0 place-items-center">
        <X className="size-5" aria-hidden="true" />
      </button>
    </aside>
  );
}
