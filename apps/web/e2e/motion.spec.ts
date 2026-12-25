import type { Page } from '@playwright/test';
import { BRAND } from '@voyage/shared';
import { SOFTWARE } from '../components/three/software';
import { expect, fitsWidth, signIn, test, uz, watchConsole } from './helpers';

const text = uz.landing;
// Models need a graphics card. Without one the site shows pictures.
test.use({ launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist'] } });
const hasCard = (page: Page) =>
  page.evaluate((software) => {
    const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    const info = context?.getExtension('WEBGL_debug_renderer_info');
    return Boolean(context && info && !new RegExp(software, 'i').test(String(context.getParameter(info.UNMASKED_RENDERER_WEBGL))));
  }, SOFTWARE.source);
/** Whether the 3D library was asked for, by the page or by its worker. */
const watchLibrary = (page: Page) => {
  const scripts: Promise<string>[] = [];
  page.on('response', (response) => {
    if (response.url().endsWith('.js')) scripts.push(response.text().catch(() => ''));
  });
  return async () => (await Promise.all(scripts)).some((script) => script.includes('WebGLRenderer'));
};

test('the landing page moves, and every tile of it can be tried', async ({ page }) => {
  const problems = watchConsole(page);
  const library = watchLibrary(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  // The model arrives by itself after the page, and only for the tiles near the window.
  const card = await hasCard(page);
  await expect(page.locator('[data-model]').first()).toHaveAttribute('data-model', card ? 'live' : 'picture', { timeout: 20_000 });
  expect(await library()).toBe(card);
  // The picture was there first and leaves as soon as the model covers it.
  if (card) await expect(page.getByRole('img', { name: text.book }).first().locator('img')).toHaveCount(0);
  const words = page.getByRole('button', { name: uz.steps['2'], exact: true });
  await words.click();
  await expect(words).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(text.formats.about['2'])).toBeVisible();
  await expect(page.getByRole('button', { name: text.formats.play })).toBeVisible();

  const tile = page.locator('[data-cue]').filter({ hasText: text.typeText });
  await expect(tile).not.toHaveAttribute('data-in');
  await expect(tile.locator('.enter')).toHaveCSS('opacity', '0');
  await tile.scrollIntoViewIfNeeded();
  await expect(tile.locator('.enter')).toHaveCSS('opacity', '1');

  await page.getByRole('button', { name: text.show }).click();
  // The side that faces away can be neither clicked nor reached with Tab.
  const [front, back] = [page.locator('.flip-face').first(), page.locator('.flip-back')];
  await expect(front).toHaveAttribute('inert');
  await expect(back).not.toHaveAttribute('inert');
  await back.getByRole('button', { name: text.nextWord }).click();
  await expect(front).not.toHaveAttribute('inert');

  const field = page.getByLabel(text.typeField);
  const line = (await tile.locator('[lang=en]').textContent())!;
  await field.pressSequentially(line, { delay: 20 });
  await expect(tile.getByText('100%')).toBeVisible();
  await expect(tile.getByText(/^\d+ soʻz\/daq$/)).toBeVisible();

  const duel = page.locator('[data-cue]').filter({ hasText: text.duelAsk });
  await duel.getByRole('button').first().click();
  await expect(duel.getByRole('status')).toHaveText(new RegExp(`${text.duelRight.replace(/[!.]/g, '\\$&')}|${text.duelWrong.replace(/[!.]/g, '\\$&')}`));
  await duel.getByRole('button', { name: text.duelNext }).click();
  await expect(duel.getByRole('status')).toBeEmpty();
  expect(problems).toEqual([]);
});

test('the school emblem closes the landing page', async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto('/');
  const emblem = page.getByRole('contentinfo').getByRole('img', { name: text.emblem });
  await emblem.scrollIntoViewIfNeeded();
  const card = await hasCard(page);
  await expect(emblem.locator('[data-model]')).toHaveAttribute('data-model', card ? 'live' : 'picture', { timeout: 20_000 });
  await expect(page.getByRole('banner').getByRole('link', { name: BRAND.name })).toBeVisible();
  expect(problems).toEqual([]);
});

test('a picture stands in while a model is late', async ({ page }) => {
  // A worker that never answers, as on a very slow connection.
  await page.addInitScript(() =>
    Object.assign(window, {
      Worker: class extends EventTarget {
        postMessage() {}
      },
    }),
  );
  await page.goto('/');
  await expect(page.locator('[data-model]').first()).toHaveAttribute('data-model', 'waiting');
  await expect(page.locator('img[src*="book.webp"]').first()).toBeVisible({ timeout: 10_000 });
});

for (const [device, args] of [
  ['without a graphics card', ['--disable-gpu']],
  ['that draws in software', ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']],
  ['with an old browser', []],
] as const)
  test(`a device ${device} gets pictures and never loads the 3D library`, async ({ playwright }) => {
    const browser = await playwright.chromium.launch({ channel: 'chrome', args: [...args] });
    const page = await browser.newPage({ baseURL: 'http://localhost:3100', locale: 'uz-UZ' });
    const problems = watchConsole(page);
    const library = watchLibrary(page);
    if (!args.length) await page.addInitScript(() => Reflect.deleteProperty(HTMLCanvasElement.prototype, 'transferControlToOffscreen'));
    await page.goto('/');
    // The picture stands there from the first moment; the decision itself may take a while when the processor also draws for other tests.
    await expect(page.locator('img[src*="book.webp"]').first()).toBeVisible();
    await expect(page.locator('[data-model]').first()).toHaveAttribute('data-model', 'picture', { timeout: 20_000 });
    await page.getByRole('button', { name: uz.steps['9'], exact: true }).click();
    await expect(page.locator('img[src*="step-09"]').first()).toBeVisible();
    expect(await library()).toBe(false);
    expect(problems).toEqual([]);
    await browser.close();
  });

test('with less motion nothing waits, moves or plays by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const part of await page.locator('.enter').all()) await expect(part).toHaveCSS('opacity', '1');
  await expect(page.getByRole('button', { name: text.formats.play })).toBeVisible();
});

test('with less motion a turned screen is right in its first frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    const title = document.querySelector('h1')!;
    const look = () => {
      if (window.innerWidth === 360) seen.push(parseFloat(getComputedStyle(title).fontSize));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.setViewportSize({ width: 360, height: 900 });
  await page.waitForFunction(() => (window as unknown as { seen: number[] }).seen.length > 5);
  const sizes = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(new Set(sizes).size).toBe(1);
  expect(sizes[0]).toBeLessThan(60);
});

test('without scripts the landing page is complete', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(text.title);
  for (const part of await page.locator('.enter').all()) await expect(part).toHaveCSS('opacity', '1');
  await expect(page.locator('img[src*="book.webp"]').first()).toBeVisible();
});

test('a phone keeps its own width on the pages with 3D', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  for (const path of ['/', '/login', '/no-such-page']) {
    // Tiles that have not come in yet wait outside the window on purpose. They must not widen it.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(path);
    expect(await page.evaluate(() => innerWidth), path).toBe(390);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    expect(await page.evaluate(() => innerWidth), path).toBe(390);
    expect(await fitsWidth(page), path).toBe(true);
  }
  await signIn(page, 'student06');
  await expect(page.getByRole('list', { name: uz.practice.all })).toBeVisible();
  expect(await page.evaluate(() => innerWidth)).toBe(390);
});
