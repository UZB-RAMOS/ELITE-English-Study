import { BRAND, type Locale } from '@voyage/shared';
import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { env } from './env';
import { LOCALES } from './locales';

/** The only pages that search engines may show. /verify/[code] is also open, but it is never listed. */
export const PUBLIC_PATHS = ['/', '/events', '/contests', '/help', '/contact', '/terms', '/privacy'] as const;
export const OG_SIZE = { width: 1200, height: 630 };
export type OgImage = 'home' | 'events' | 'contest' | 'verify' | 'help';

export const localized = (path: string, locale: Locale): string => (locale === env().DEFAULT_LOCALE ? path : `${path}?lang=${locale}`);
export const languageLinks = (path: string): Record<string, string> => ({
  ...Object.fromEntries(LOCALES.map((locale) => [locale, localized(path, locale)])),
  'x-default': path,
});

interface Page {
  path: string;
  title: string;
  description: string;
  image: OgImage;
}
/** Title, description, canonical address, language versions and social cards of one public page. */
export const publicPage = async ({ path, title, description, image }: Page): Promise<Metadata> => {
  const locale = await getLocale();
  const url = localized(path, locale);
  const images = [{ url: `/og/${image}?lang=${locale}`, ...OG_SIZE, alt: title }];
  return {
    title: path === '/' ? { absolute: `${title} · ${BRAND.name}` } : title,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: url, languages: languageLinks(path) },
    openGraph: { type: 'website', siteName: BRAND.name, title, description, url, locale, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
};
