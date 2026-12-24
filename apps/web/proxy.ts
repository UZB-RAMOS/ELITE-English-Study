import { NextResponse, type NextRequest } from 'next/server';
import { asLocale, LOCALE_COOKIE, LOCALE_HEADER } from './lib/locales';

/**
 * Adds a per-request Content-Security-Policy. Authorisation is NOT done here: every page and route handler
 * checks the session itself.
 */
export const proxy = (request: NextRequest) => {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const dev = process.env.NODE_ENV === 'development';
  const socket = process.env.REALTIME_URL ? new URL(process.env.REALTIME_URL).origin : '';
  const realtime = socket && ` ${socket} ${socket.replace(/^http/, 'ws')}`;
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    // React writes style attributes (progress bars, hero layers); a nonce cannot cover those.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "media-src 'self' blob:",
    `connect-src 'self'${realtime}${dev ? ' ws:' : ''}`,
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('x-request-id', crypto.randomUUID());
  headers.set('Content-Security-Policy', policy);
  const lang = asLocale(request.nextUrl.searchParams.get('lang'));
  headers.delete(LOCALE_HEADER);
  if (lang) headers.set(LOCALE_HEADER, lang);
  const response = NextResponse.next({ request: { headers } });
  // Visitors keep the language they chose. Signed-in readers have it in their account.
  if (lang && !request.cookies.has('session')) response.cookies.set(LOCALE_COOKIE, lang, { path: '/', sameSite: 'lax', maxAge: 31_536_000 });
  response.headers.set('Content-Security-Policy', policy);
  return response;
};

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|brand/|mascot/|steps/|courses/[\\w-]+\\.webp|badges/|shop/[\\w-]+\\.webp|empty/|games/[\\w-]+\\.webp|audio/|certificates/).*)',
  ],
};
