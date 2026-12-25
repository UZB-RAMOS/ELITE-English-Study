import type { Page } from '@playwright/test';
import { BRAND, LADDER, TASTER } from '@voyage/shared';
import { expect, fitsWidth, test, uz, watchConsole } from './helpers';

const text = uz.landing;
const lesson = text.lesson;
/** Everything that leaves the browser and is not a plain download of a file. */
const watchSending = (page: Page) => {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') sent.push(`${request.method()} ${request.url()}`);
  });
  return sent;
};

test('a visitor finishes the mini-lesson without an account, and nothing is sent', async ({ page, context }) => {
  await context.grantPermissions(['microphone']);
  const problems = watchConsole(page);
  const sent = watchSending(page);
  await page.goto('/');
  await page.locator('#try').scrollIntoViewIfNeeded();
  const tile = page.locator('#try');
  const [check, next] = [tile.getByRole('button', { name: lesson.check }), tile.getByRole('button', { name: lesson.next })];

  await expect(check).toBeDisabled();
  await tile.getByRole('button', { name: lesson.play, exact: true }).click();
  // On a slow computer the page is drawn before its scripts arrive, and until then a click does nothing.
  await expect(async () => {
    await tile.getByRole('button', { name: TASTER.listen.options[0] }).click();
    await expect(check).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await check.click();
  await expect(tile.getByRole('status')).toContainText(lesson.right);
  await next.click();
  // The keyboard and a screen reader land on the new task.
  await expect(tile.getByRole('heading', { name: lesson.task.word })).toBeFocused();

  // One wrong answer is explained and does not stop the lesson.
  await tile.getByRole('button', { name: lesson.option.house }).click();
  await check.click();
  await expect(tile.getByRole('status')).toContainText(lesson.option.friend);
  await next.click();

  for (const word of TASTER.order.answers[0].split(' '))
    await tile.getByRole('list', { name: lesson.pool }).getByRole('button', { name: word, exact: true }).click();
  await check.click();
  await expect(tile.getByRole('status')).toContainText(lesson.right);
  await next.click();

  await tile.getByLabel(lesson.field).fill('Is');
  await tile.getByLabel(lesson.field).press('Enter');
  await expect(tile.getByRole('status')).toContainText(lesson.right);
  await next.click();

  await tile.getByRole('button', { name: lesson.record }).click();
  await expect(tile.getByRole('timer')).toHaveText('0:01');
  await tile.getByRole('button', { name: lesson.stop }).click();
  await expect(tile.getByRole('button', { name: lesson.mine })).toBeVisible();
  await tile.getByRole('button', { name: lesson.said }).click();

  await tile.getByRole('button', { name: TASTER.reply.options[1] }).click();
  await check.click();
  await next.click();
  await expect(tile.getByRole('heading', { name: lesson.done.replace('{total}', '5').replace('{right}', '4') })).toBeVisible();
  const chat = new URL((await tile.getByRole('link', { name: lesson.doneAction }).getAttribute('href'))!);
  expect(chat.origin + chat.pathname).toBe(`https://t.me/${BRAND.telegram}`);
  expect(chat.searchParams.get('text')).toContain('4');
  expect(sent).toEqual([]);
  expect(problems).toEqual([]);
});

test('the name of a visitor makes a greeting and stays in the page', async ({ page }) => {
  const sent = watchSending(page);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await page.goto('/');
  await page.getByLabel(text.name.label).fill('Aziza <b>');
  await expect(page.getByText('Hello, Aziza b! Nice to meet you.')).toBeVisible();
  expect(asked.filter((url) => url.includes('Aziza'))).toEqual([]);
  expect(sent).toEqual([]);
});

test('the stairs show every level, and the short check climbs as far as the answers are right', async ({ page }) => {
  await page.goto('/');
  const part = page.locator('#level');
  await part.getByRole('button', { name: 'B1', exact: true }).click();
  await expect(part.getByText(text.level.can.B1)).toBeVisible();
  const answer = async (index: number, right: boolean) => {
    const [prompt, good, bad] = LADDER.flatMap(({ items }) => items)[index]!;
    await expect(part.getByText(prompt)).toBeVisible();
    await part.getByRole('button', { name: right ? good : bad, exact: true }).click();
  };
  await part.getByRole('button', { name: text.level.start }).click();
  for (const index of [0, 1, 2, 3]) await answer(index, true);
  await answer(4, false);
  await expect(part.getByText(text.level.result.replace('{level}', 'A2'), { exact: true })).toBeVisible();
  const chat = new URL((await part.getByRole('link', { name: text.level.action }).getAttribute('href'))!);
  expect(chat.searchParams.get('text')).toContain('A2');
  await part.getByRole('button', { name: text.level.again }).click();
  for (const index of LADDER.flatMap(({ items }) => items).keys()) await answer(index, true);
  await expect(part.getByText(text.level.result.replace('{level}', 'C1'), { exact: true })).toBeVisible();
});

test('every screen gets its own design and never scrolls sideways', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  for (const [width, height] of [
    [360, 740],
    [390, 844],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const name = `${width}x${height}`;
    expect(await fitsWidth(page), name).toBe(true);
    const [title, model] = [await box('h1'), await box('[data-model]')];
    const dock = page.getByRole('navigation', { name: text.menu });
    // Phone: the model above the text and a menu under the thumb. Tablet: the text above the model. Laptop: side by side.
    if (width < 768) {
      await expect(dock, name).toBeVisible();
      expect(model.y, name).toBeLessThan(title.y);
    } else {
      await expect(dock, name).toBeHidden();
      if (width < 1024) expect(title.y, name).toBeLessThan(model.y);
      else expect(title.x + title.width, name).toBeLessThanOrEqual(model.x);
    }
    // The headline and the first action need no scrolling. A phone also has the action in its menu.
    const action = await box('a[href="#try"]');
    expect(title.y + title.height, name).toBeLessThan(height);
    if (width >= 768) expect(action.y + action.height, name).toBeLessThanOrEqual(height);
  }
});
