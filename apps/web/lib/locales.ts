import type { Locale } from '@voyage/shared';

export const LOCALES = ['uz', 'ru', 'en'] as const satisfies readonly Locale[];
export const LOCALE_COOKIE = 'locale';
/** Set by proxy.ts from `?lang=`, so every language of a public page has its own address for search engines. */
export const LOCALE_HEADER = 'x-locale';
export const LANGUAGE_NAMES: Record<Locale, string> = { uz: 'Oʻzbekcha', ru: 'Русский', en: 'English' };
export const asLocale = (value: string | null | undefined): Locale | undefined => LOCALES.find((locale) => locale === value);
