import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';
/** Everything is closed except the public pages and what they need to be drawn. The longest rule wins. */
export default function robots(): MetadataRoute.Robots {
  const site = new URL(env().APP_URL).origin;
  return {
    rules: {
      userAgent: '*',
      allow: [
        '/$',
        '/?lang=',
        '/events',
        '/contests',
        '/help',
        '/contact',
        '/terms',
        '/privacy',
        '/verify/',
        '/og/',
        '/_next/static/',
        '/_next/image',
        '/icon.svg',
        '/brand/',
        '/steps/',
        '/mascot/',
        '/games/*.webp',
        '/empty/',
      ],
      disallow: ['/', '/contests/certificates'],
    },
    sitemap: `${site}/sitemap.xml`,
  };
}
