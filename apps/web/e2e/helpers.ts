import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Browser, type Page } from '@playwright/test';

export { expect };
/** Extra profiles are closed after every test. Left open, their models would keep drawing and slow the next tests down. */
export const test = base.extend<{ tidy: void }>({
  tidy: [
    async ({ browser }, use) => {
      await use();
      await Promise.all(browser.contexts().map((context) => context.close()));
    },
    { auto: true },
  ],
});

/** The texts of the site, so a test names a button the way the student sees it. */
export const uz = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../messages/uz.json'), 'utf8')) as typeof import('../messages/uz.json');

export const PASSWORD = 'voyage-demo-2026';

export const signIn = async (page: Page, login: string, home = 'dashboard') => {
  await page.goto('/login');
  await page.getByLabel('Oʻquvchi ID yoki telefon raqami').fill(login);
  await page.getByLabel('Parol', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Kirish', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${home}$`));
};

/** Collects console errors, warnings and uncaught exceptions; tests assert the list is empty. */
export const watchConsole = (page: Page): string[] => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${message.text()} ${message.location().url}`);
  });
  page.on('pageerror', (error) => problems.push(`exception: ${error.message}`));
  return problems;
};

/** True when nothing sticks out of the viewport horizontally. The page clips its sides, which would hide a mistake, so the clip is lifted while measuring. */
export const fitsWidth = (page: Page) =>
  page.evaluate(() => {
    const parts = [document.documentElement, document.body];
    for (const part of parts) part.style.overflowX = 'visible';
    const fits = document.documentElement.scrollWidth <= document.documentElement.clientWidth;
    for (const part of parts) part.style.removeProperty('overflow-x');
    return fits;
  });

/** A separate browser profile, already signed in. */
export const person = async (browser: Browser, login: string, home = 'dashboard', permissions: string[] = []) => {
  const page = await (await browser.newContext({ permissions })).newPage();
  await signIn(page, login, home);
  return page;
};
/** JSON calls the way the site makes them: the session cookie plus the right origin. */
export const call = async (page: Page, method: 'GET' | 'POST' | 'PUT' | 'DELETE', address: string, data?: unknown) => {
  const response = await page.request.fetch(address, { method, headers: { origin: 'http://localhost:3100' }, ...(data !== undefined && { data }) });
  const body = (await response.json().catch(() => null)) as { ok: boolean; data?: unknown; error?: { code: string } } | null;
  return { status: response.status(), code: body?.error?.code, data: body?.data };
};
