'use client';
import type { Locale } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { callApi } from '@/lib/client-api';
import { LANGUAGE_NAMES, LOCALES } from '@/lib/locales';

export function LanguageChoice({ current }: { current: Locale }) {
  const t = useTranslations('common');
  const router = useRouter();
  const choose = async (locale: Locale) => {
    if ((await callApi('/api/me/preferences', { locale }, 'PATCH')).ok) router.refresh();
  };
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{t('language')}</legend>
      <div className="flex flex-wrap gap-2">
        {LOCALES.map((item) => (
          <button
            key={item}
            type="button"
            lang={item}
            aria-pressed={item === current}
            onClick={() => choose(item)}
            className="btn btn-secondary aria-pressed:bg-primary aria-pressed:text-primary-contrast px-4!"
          >
            {LANGUAGE_NAMES[item]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
