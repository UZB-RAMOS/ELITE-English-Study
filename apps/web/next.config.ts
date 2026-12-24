import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import manifest from './package.json' with { type: 'json' };

// One .env at the repository root serves the web app, the realtime service and the scripts.
const root = path.resolve(import.meta.dirname, '../..');
const envFile = path.join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

const config: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_APP_VERSION: manifest.version },
  turbopack: { root },
  // The quality is part of every picture's address. A new number makes browsers ask again after the pictures were redrawn.
  images: { formats: ['image/avif', 'image/webp'], qualities: [84], minimumCacheTTL: 86_400, localPatterns: [{ pathname: '/**', search: '' }] },
  headers: async () => [
    { source: '/:path*', headers: securityHeaders },
    // Pictures of the heroes keep their names. A day in the browser saves a question per layer and visit.
    { source: '/hero/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  ],
};

/** Messages are compiled during the build, so the message parser never reaches the browser. */
export default createNextIntlPlugin({
  requestConfig: './i18n/request.ts',
  experimental: { messages: { path: './messages', format: 'json', locales: 'infer', precompile: true } },
})(config);
