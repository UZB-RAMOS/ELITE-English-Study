import { gzipSync } from 'node:zlib';
import { expect, signIn, test } from './helpers';

const LIMIT_KB = 200;
const PUBLIC = ['/', '/login', '/events', '/contests', '/help'];
const ROUTES = [
  '/dashboard',
  '/courses',
  '/practice',
  '/practice/listening',
  '/practice/letters/next-letter',
  '/practice/flashcards',
  '/battle',
  '/typing',
  '/games',
  '/games/hangman',
  '/blog',
  '/leaderboard',
  '/shop',
  '/payments',
  '/profile',
  '/settings',
];

/** Counts the scripts named in the HTML of each page. What a page loads later by itself is not part of the first load. */
test('the first JavaScript of every page stays inside the budget', async ({ page }) => {
  test.setTimeout(90_000);
  const sizes = new Map<string, number>();
  const measure = async (path: string) => {
    const response = await page.request.get(path);
    expect(response.status(), path).toBe(200);
    const files = new Set(
      [...(await response.text()).matchAll(/<(?:script|link)[^>]+(?:src|href)="(\/_next\/static\/[^"]+\.js)[^"]*"[^>]*>/g)]
        .filter((match) => !match[0].includes('noModule'))
        .map((match) => match[1]!),
    );
    for (const file of files) if (!sizes.has(file)) sizes.set(file, gzipSync(await (await page.request.get(file)).body()).length);
    return Math.round([...files].reduce((sum, file) => sum + sizes.get(file)!, 0) / 1024);
  };
  const result: Record<string, number> = {};
  for (const path of PUBLIC) result[path] = await measure(path);
  await signIn(page, 'student10');
  for (const path of ROUTES) result[path] = await measure(path);
  console.log(`First JavaScript, KB gzip: ${JSON.stringify(result)}`);
  expect(Object.entries(result).filter(([, size]) => size > LIMIT_KB)).toEqual([]);
});
