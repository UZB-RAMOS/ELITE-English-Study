import { expect, signIn, test, uz, watchConsole } from './helpers';

const SITE = 'http://localhost:3100';
const PAGES = ['/', '/events', '/contests', '/help', '/contact', '/terms', '/privacy'];

test('public pages are ready for search engines in three languages', async ({ page }) => {
  const problems = watchConsole(page);
  const titles = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    const title = await page.title();
    expect(title).toMatch(/ELITE English Study Centre$/);
    titles.add(title);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description!.length).toBeLessThanOrEqual(160);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE + (path === '/' ? '' : path));
    await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveAttribute('href', new RegExp(`\\?lang=ru$`));
    await expect(page.locator('h1')).toHaveCount(1);
    for (const landmark of ['banner', 'main', 'contentinfo'] as const) await expect(page.getByRole(landmark)).toHaveCount(1);
    const picture = await page.request.get((await page.locator('meta[property="og:image"]').getAttribute('content'))!);
    expect(picture.headers()['content-type']).toBe('image/png');
  }
  expect(titles.size).toBe(PAGES.length);
  const data = JSON.parse((await page.goto('/events').then(() => page.locator('script[type="application/ld+json"]').textContent()))!);
  expect(data[0]).toMatchObject({ '@type': 'Event', organizer: { name: 'ELITE English Study Centre' } });
  const robots = await (await page.request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /\n');
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  const map = await (await page.request.get('/sitemap.xml')).text();
  expect(map.match(/<loc>/g)).toHaveLength(PAGES.length);
  expect(map).not.toContain('dashboard');
  await page.goto('/login');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await page.goto('/events');
  await page.getByRole('link', { name: 'Русский' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await page.goto('/contests');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  expect(problems).toEqual([]);
});

test('the site can be installed, shows an offline page and stores no private page', async ({ page, context }) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).headers()['content-type']).toBe('image/png');
  await signIn(page, 'student07');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.goto('/leaderboard');
  // Today's cards are the one thing a student may open without a connection.
  await page.goto('/practice/flashcards');
  await page.goto('/dashboard');
  await context.setOffline(true);
  await expect(page.getByText(uz.common.offline)).toBeVisible();
  await page.goto('/courses');
  await expect(page.getByRole('heading', { name: 'Internet yoʻq' })).toBeVisible();
  await page.goto('/practice/flashcards');
  await expect(page.getByText(/^\d+\/\d+-kartochka$/)).toBeVisible();
  const saved = await page.evaluate(async () =>
    (
      await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname)))
    ).flat(),
  );
  expect(saved.length).toBeGreaterThan(2);
  expect(
    saved.filter(
      (path) => !path.startsWith('/_next/static/') && !/^\/(brand|mascot|steps|empty|audio)\//.test(path) && path !== '/offline.html' && path !== '/icon.svg',
    ),
  ).toEqual(['/practice/flashcards']);
  await context.setOffline(false);
  await page.goto('/courses');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('an ended session is explained on the sign-in page', async ({ page, context }) => {
  await signIn(page, 'student07');
  const cookie = (await context.cookies()).find((item) => item.name === 'session')!;
  await context.addCookies([{ ...cookie, value: 'x'.repeat(43) }]);
  await page.goto('/dashboard');
  await expect(page.getByText('Sessiya tugagan. Qaytadan kiring.')).toBeVisible();
});

test('a reader who asks for more contrast gets it', async ({ page }) => {
  await page.goto('/events');
  const colour = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((node) => getComputedStyle(node).color);
  expect(await colour('main .text-muted')).not.toBe(await colour('h1'));
  await page.emulateMedia({ contrast: 'more' });
  expect(await colour('main .text-muted')).toBe(await colour('h1'));
});
