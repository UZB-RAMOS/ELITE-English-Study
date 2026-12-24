import { BRAND } from '@voyage/shared';
import type { MetadataRoute } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

export const dynamic = 'force-dynamic';
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [t, lang] = [await getTranslations('landing'), await getLocale()];
  return {
    id: '/',
    name: BRAND.name,
    short_name: BRAND.short,
    description: t('description'),
    lang,
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#f3ede3',
    theme_color: '#f3ede3',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
