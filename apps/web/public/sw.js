/*
 * Static files never change (their names contain a hash) and are kept for good.
 * Two kinds of pages are kept too: today's flashcards and the last opened lesson. They belong to one person,
 * so they are erased when the person signs out. API answers and private files are never stored.
 */
const STATIC = 'voyage-static-v6';
const SHELL = 'voyage-shell-v6';
const PAGES = 'voyage-pages-v6';
const OFFLINE = '/offline.html';
const LIMIT = 300;
const CARDS = '/practice/flashcards';
const LESSON = /^\/lessons\/[\w-]+$/;
const PICTURES = /^\/(brand|mascot|steps|empty|audio)\//;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll([OFFLINE, '/icon.svg', '/empty/offline.webp', '/brand/logo-mark.svg']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (![STATIC, SHELL, PAGES].includes(name)) await caches.delete(name);
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'forget') event.waitUntil(caches.delete(PAGES));
});

/** One saved copy per kind of page: the newest one replaces the older. */
const remember = async (url, response) => {
  const cache = await caches.open(PAGES);
  for (const key of await cache.keys()) {
    const { pathname } = new URL(key.url);
    if (url.pathname === CARDS ? pathname === CARDS : pathname !== CARDS) await cache.delete(key);
  }
  await cache.put(url.pathname, response);
};
const openPage = async (event) => {
  const url = new URL(event.request.url);
  try {
    const response = (await event.preloadResponse) || (await fetch(event.request));
    if (response.ok && !response.redirected && (url.pathname === CARDS || LESSON.test(url.pathname))) event.waitUntil(remember(url, response.clone()));
    return response;
  } catch {
    const pages = await caches.open(PAGES);
    return (await pages.match(url.pathname)) || (await caches.match(OFFLINE)) || Response.error();
  }
};

const openStatic = async (request) => {
  const cache = await caches.open(STATIC);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.status === 200) {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    for (const key of keys.slice(0, Math.max(0, keys.length - LIMIT))) await cache.delete(key);
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return;
  if (request.mode === 'navigate') event.respondWith(openPage(event));
  else if (url.pathname.startsWith('/_next/static/') || url.pathname === '/icon.svg' || PICTURES.test(url.pathname)) event.respondWith(openStatic(request));
});
