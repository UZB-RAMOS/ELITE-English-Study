import './globals.css';
import golos from '@fontsource-variable/golos-text/files/golos-text-latin-wght-normal.woff2';
import noto from '@fontsource-variable/noto-sans/files/noto-sans-latin-wght-normal.woff2';
import { BRAND } from '@voyage/shared';
import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { preload } from 'react-dom';
import { BrowserRuntime } from '@/components/shell/browser-runtime';
import { env } from '@/lib/env';
import { readLocale, readMode, readReducedMotion, readTheme } from '@/lib/preferences';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('landing');
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: BRAND.name, template: `%s | ${BRAND.name}` },
    description: t('description'),
    robots: { index: false },
  };
};

/** --bg of styles/themes.css, for the bar of the browser. */
const BACKGROUND = {
  ELITE: { light: '#f3ede3', dark: '#070505' },
  ESKI: { light: '#eef1f6', dark: '#141a26' },
  PIXEL: { light: '#d9e8c4', dark: '#1b1030' },
  NEON: { light: '#f1f1fc', dark: '#08070f' },
} as const;
export const generateViewport = async (): Promise<Viewport> => {
  const [theme, mode] = await Promise.all([readTheme(), readMode()]);
  const color = BACKGROUND[theme];
  return {
    viewportFit: 'cover',
    themeColor:
      mode === 'SYSTEM'
        ? [
            { media: '(prefers-color-scheme: light)', color: color.light },
            { media: '(prefers-color-scheme: dark)', color: color.dark },
          ]
        : color[mode === 'DARK' ? 'dark' : 'light'],
  };
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, theme, mode, reduced] = await Promise.all([readLocale(), readTheme(), readMode(), readReducedMotion()]);
  preload(theme === 'ELITE' ? golos : noto, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  return (
    <html lang={locale} data-theme={theme} data-mode={mode} data-motion={reduced ? 'reduce' : 'full'}>
      <body>
        <NextIntlClientProvider>
          <BrowserRuntime />
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
