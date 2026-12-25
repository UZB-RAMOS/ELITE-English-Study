import type { Page } from '@playwright/test';
import { battleQuestions } from '../../../packages/db/prisma/content/battle';
import { call, expect, person, signIn, test, uz, watchConsole } from './helpers';

const bank = new Map(
  Object.values(battleQuestions)
    .flatMap((levels) => Object.values(levels).flat())
    .map((line) => line.split('|') as [string, string]),
);
/** Answers every question correctly until the result appears. */
const play = async (page: Page) => {
  for (let number = 1; number <= 10; number += 1) {
    await expect(page.getByText(`${number}/10-savol`)).toBeVisible({ timeout: 25_000 });
    const prompt = (await page.locator('main section h2').first().textContent())!;
    await page
      .locator('main section ol button')
      .filter({ has: page.getByText(bank.get(prompt)!, { exact: true }) })
      .click();
  }
};
/** Presses the first answer of every question, right or not. */
const tapFirst = async (page: Page) => {
  const again = page.getByRole('button', { name: uz.battle.rematch });
  while (!(await again.isVisible())) {
    await page
      .locator('main section ol button:enabled')
      .first()
      .click({ timeout: 1_000 })
      .catch(() => undefined);
  }
};

test('practice with the bot is played to the end and pays no bolts', async ({ page }) => {
  test.setTimeout(150_000);
  const problems = watchConsole(page);
  await signIn(page, 'student02');
  await page.goto('/battle');
  await page.getByRole('button', { name: uz.battle.bot }).click();
  await play(page);
  await expect(page.getByRole('button', { name: uz.battle.rematch })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(uz.battle.botNote)).toBeVisible();
  await expect(page.getByText(uz.battle.flawless)).toBeVisible();
  expect(problems).toEqual([]);
});

test('a student invites a classmate by link; a reload returns to the match and the winner is paid', async ({ browser }) => {
  test.setTimeout(180_000);
  const [host, guest] = await Promise.all([person(browser, 'student03', 'dashboard', ['clipboard-read', 'clipboard-write']), person(browser, 'student04')]);
  await host.goto('/battle');
  await host.getByRole('button', { name: uz.battle.room }).click();
  await host.getByRole('button', { name: '3', exact: true }).click();
  await host.getByRole('button', { name: uz.battle.createRoom }).click();
  await host.getByRole('button', { name: uz.battle.copyLink }).click();
  await guest.goto(await host.evaluate(() => navigator.clipboard.readText()));
  await expect(guest.getByText('Xona: 2/3')).toBeVisible();
  await host.getByRole('button', { name: uz.battle.startNow }).click();
  await expect(guest.getByText('1/10-savol')).toBeVisible({ timeout: 15_000 });
  await guest.reload();
  await expect(guest.getByText(/\d+\/10-savol/)).toBeVisible({ timeout: 15_000 });
  await Promise.all([play(host), tapFirst(guest)]);
  await expect(host.getByText(uz.battle.won)).toBeVisible({ timeout: 25_000 });
  await expect(host.getByText(uz.battle.firstWin)).toBeVisible();
});

test('a word game runs on the server: the answer is never in the page and a forged result is refused', async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, 'student02');
  await page.goto('/games/hangman');
  const started = page.waitForResponse((response) => /\/api\/games\/hangman$/.test(response.url()) && response.request().method() === 'POST');
  await page.getByRole('button', { name: uz.games.start }).click();
  const { data } = (await (await started).json()) as { data: { id: string } };
  expect(JSON.stringify(data)).not.toMatch(/"(answer|word|solution)":"[a-z]/i);
  const end = page.getByText(uz.games.won).or(page.getByText(uz.games.notWon));
  for (const letter of 'etaoinshrdlucmfwypvbgkjqxz') {
    if (await end.isVisible()) break;
    const key = page.getByRole('button', { name: letter, exact: true });
    if (await key.isEnabled({ timeout: 500 }).catch(() => false)) await key.click({ timeout: 2_000 }).catch(() => undefined);
    await expect(key.or(end).first()).toBeVisible();
  }
  await expect(end).toBeVisible();
  expect((await call(page, 'PUT', `/api/games/sessions/${data.id}`, { score: 9999, state: 'WON' })).status).toBeGreaterThanOrEqual(400);
  expect(problems).toEqual([]);
});

test('a teacher leads a live quiz and a student answers by code link', async ({ browser }) => {
  test.setTimeout(120_000);
  const [teacher, student] = await Promise.all([person(browser, 'teacher', 'admin', ['clipboard-read', 'clipboard-write']), person(browser, 'student11')]);
  await teacher.goto('/games/live-quiz');
  await teacher.getByRole('button', { name: uz.games.openRoom }).click();
  await teacher.getByRole('button', { name: uz.games.copyLink }).click();
  await student.goto(await teacher.evaluate(() => navigator.clipboard.readText()));
  await expect(teacher.getByText(/^1 oʻquvchi qoʻshildi/)).toBeVisible({ timeout: 15_000 });
  await teacher.getByRole('button', { name: uz.games.start }).click();
  for (let number = 1; ; number += 1) {
    await expect(student.getByText(new RegExp(`^${number}/\\d+-savol`))).toBeVisible({ timeout: 15_000 });
    await student.locator('main ol button:enabled, main ul button:enabled').first().click();
    const finish = teacher.getByRole('button', { name: uz.games.finish });
    const next = teacher.getByRole('button', { name: uz.games.nextQuestion });
    await expect(finish.or(next).first()).toBeVisible({ timeout: 15_000 });
    if (await finish.isVisible()) {
      await finish.click();
      break;
    }
    await next.click();
  }
  await expect(student.getByText(/Gʻolib|gʻolib|Oʻyin tugadi/).first()).toBeVisible();
});

/** Types like a person: the pause changes from key to key. */
const type = async (page: Page, text: string, average = 45) => {
  for (const [index, key] of [...text].entries())
    await page.keyboard
      .press(key === ' ' ? 'Space' : key === '\n' ? 'Enter' : key, { delay: average + ((index * 37) % 50) - 25 })
      .catch(() => page.keyboard.insertText(key));
};

test('a typed story is measured by the server, pasting is refused and a robot is flagged', async ({ page }) => {
  test.setTimeout(120_000);
  const problems = watchConsole(page);
  await signIn(page, 'student02');
  await page.goto('/typing?story=morning');
  await page.getByRole('button', { name: uz.typing.start, exact: true }).click();
  const field = page.getByRole('textbox', { name: uz.typing.input });
  await expect(field).toBeFocused();
  await field.evaluate((node) => node.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true })));
  await expect(page.getByText('harflab yozing')).toBeVisible();
  await type(page, (await page.locator('#typing-text').textContent())!);
  const report = page.getByRole('status').filter({ hasText: uz.typing.speed });
  await expect(report).toBeVisible();
  await expect(report).toContainText('100%');
  expect(problems).toEqual([]);

  const run = (await call(page, 'POST', '/api/typing/runs', { mode: 'RACE' })).data as { token: string; text: string };
  const log = [...run.text].map((key) => [60, key]);
  expect((await call(page, 'POST', '/api/typing/runs/finish', { token: `${run.token}x`, log })).status).toBe(400);
  const robot = (await call(page, 'POST', '/api/typing/runs/finish', { token: run.token, log })).data as { flagged: boolean };
  expect(robot.flagged).toBe(true);
});
