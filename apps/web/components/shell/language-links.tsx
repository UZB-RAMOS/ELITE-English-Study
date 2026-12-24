'use client';
import type { Locale } from '@voyage/shared';
import { usePathname } from 'next/navigation';
import { LANGUAGE_NAMES, LOCALES } from '@/lib/locales';

/** Plain links to the same page in another language, `short` shows only its two letters. A full load, because the language of the document changes. */
export function LanguageLinks({ current, label, short }: { current: Locale; label: string; short?: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label={label}>
      <ul className="flex gap-4">
        {LOCALES.map((locale) => (
          <li key={locale}>
            <a
              href={`${path}?lang=${locale}`}
              lang={locale}
              hrefLang={locale}
              aria-current={locale === current ? 'true' : undefined}
              className="hover:text-text aria-[current=true]:text-text inline-flex min-h-11 items-center font-medium aria-[current=true]:font-bold"
            >
              {short && <span className="uppercase">{locale}</span>}
              <span className={short ? 'sr-only' : undefined}>{LANGUAGE_NAMES[locale]}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
