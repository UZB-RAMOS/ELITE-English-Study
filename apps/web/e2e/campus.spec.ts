import type { Page } from '@playwright/test';
import { expect, fitsWidth, person, signIn, test, uz, watchConsole } from './helpers';

const coins = async (page: Page) =>
  Number(((await page.locator('header').getByRole('button', { name: /Coin/ }).first().textContent()) ?? '').replace(/\D/g, ''));
const day = (from: number) => new Date(Date.now() + from * 86_400_000).toISOString().slice(0, 10);

test('a purchase takes the coins once, appears in the history and the wallet', async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, 'student11');
  const before = await coins(page);
  await page.goto('/shop?section=digital');
  const buy = page.getByRole('button', { name: `${uz.shop.buy}: Seriya qalqoni` });
  await buy.click();
  const dialog = page.getByRole('dialog');
  if (before < 80) {
    await expect(dialog.getByRole('button', { name: uz.shop.buy })).toBeDisabled();
    return;
  }
  await dialog.getByRole('button', { name: uz.shop.buy }).click();
  await expect(dialog).toContainText(uz.shop.done);
  await dialog.getByRole('button', { name: uz.shop.ok }).click();
  await expect.poll(() => coins(page)).toBe(before - 80);
  await page.goto('/shop?section=history');
  await expect(page.getByText('Seriya qalqoni').first()).toBeVisible();
  await page.locator('header').getByRole('button', { name: /Coin/ }).first().click();
  await expect(page.getByRole('dialog')).toContainText(uz.wallet.reason.PURCHASE);
  expect(problems).toEqual([]);
});

test('an extra class is asked for and cancelled; the bio refuses contact details', async ({ page }) => {
  await signIn(page, 'student11');
  await page.goto('/extra-class');
  await page.getByLabel(uz.extraClass.topic).fill('Present perfect');
  await page.getByLabel(uz.extraClass.date).fill(`${day(5)}T11:00`);
  await page.getByRole('button', { name: uz.extraClass.send }).click();
  await expect(page.getByText(uz.extraClass.sent)).toBeVisible();
  const request = page.getByRole('listitem').filter({ hasText: 'Present perfect' }).first();
  await expect(request).toContainText(uz.extraClass.state.REQUESTED);
  await request.getByRole('button', { name: uz.extraClass.cancel }).click();
  await page.getByRole('dialog').getByRole('button', { name: uz.extraClass.cancel }).click();
  await expect(request).toContainText(uz.extraClass.state.CANCELLED);

  await page.goto('/profile');
  await page.getByRole('button', { name: uz.profile.edit }).click();
  const bio = page.getByRole('textbox', { name: uz.profile.bio });
  await bio.fill('Menga yozing: +998 90 123 45 67');
  await page.getByRole('button', { name: uz.profile.save }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'telefon' })).toBeVisible();
  await bio.fill('I like maps and trains.');
  await page.getByRole('button', { name: uz.profile.save }).click();
  await expect(page.getByText('I like maps and trains.').first()).toBeVisible();
});

test('the interface switches to Russian and English, and looks change without a reload', async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, 'student09');
  for (const [button, lang] of [
    ['Русский', 'ru'],
    ['English', 'en'],
    ['Oʻzbekcha', 'uz'],
  ] as const) {
    await page.goto('/settings');
    // Exactly this name: the button of the English Tutor has the word in it too.
    await page.getByRole('button', { name: button, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await page.setViewportSize({ width: 360, height: 800 });
    for (const path of ['/dashboard', '/leaderboard', '/courses', '/practice', '/shop', '/payments', '/games', '/battle', '/blog']) {
      await page.goto(path);
      expect.soft(await fitsWidth(page), `${lang} ${path}`).toBe(true);
      // A raw key looks like "ns.key"; none may reach the page.
      expect
        .soft(await page.locator('main').innerText(), `${lang} ${path}`)
        .not.toMatch(/\b(admin|shop|home|errors|common|practice|games|battle|blog)\.[a-z]+[A-Za-z.]*\b/);
    }
  }
  await page.goto('/settings');
  await page.evaluate(() => Object.assign(window, { sameDocument: true }));
  const saved = page.waitForResponse((response) => response.url().endsWith('/api/me/preferences'));
  await page.getByRole('button', { name: uz.themes.modes.DARK }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', /dark/i);
  expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
  // The look changes at once; the reload has to wait until the choice is saved.
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-mode', /dark/i);
  expect(problems).toEqual([]);
});

test('a student joins and leaves an event and downloads its calendar file', async ({ page }) => {
  await signIn(page, 'student04');
  await page.goto('/events');
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Grammatika klinikasi: artikllar' }) });
  await card.getByRole('button', { name: uz.events.join }).click();
  await expect(card.getByText(uz.events.joined, { exact: true })).toBeVisible();
  const file = await page.request.get((await card.getByRole('link', { name: uz.events.calendar }).getAttribute('href'))!);
  expect(await file.text()).toMatch(/BEGIN:VEVENT[\s\S]*SUMMARY:Grammatika/);
  await card.getByRole('button', { name: uz.events.leave }).click();
  await page.getByRole('dialog').getByRole('button', { name: uz.events.leave }).click();
  await expect(card.getByRole('button', { name: uz.events.join })).toBeVisible();
});

test('a test payment is confirmed by the signed webhook and gives a receipt', async ({ page }) => {
  await signIn(page, 'student04');
  await page.goto('/payments');
  await page.getByRole('textbox', { name: uz.payments.amount }).fill('100000');
  await page.getByRole('button', { name: /^Toʻlash: 100.000/ }).click();
  await expect(page.getByText(uz.payments.mockNote)).toBeVisible();
  const id = page.url().split('/').at(-1)!;
  const forged = await page.request.post('/api/payments/webhook/mock', {
    data: { eventKey: 'x', providerRef: `mock_${id}`, state: 'PAID', amountSom: 100000 },
    headers: { 'x-mock-signature': 'a'.repeat(64) },
  });
  expect(forged.status()).toBe(401);
  await page.getByRole('button', { name: uz.payments.mock.PAID }).click();
  await expect(page.getByText(uz.payments.result.PAID)).toBeVisible();
  const receipt = await page.request.get(`/api/payments/${id}/receipt`);
  expect((await receipt.body()).subarray(0, 5).toString()).toBe('%PDF-');
  await page.goto('/payments?tab=history');
  await expect(page.getByText(uz.payments.state.PAID).first()).toBeVisible();
});

test('Premium is bought and cancelled; the price comes from the server', async ({ page }) => {
  await signIn(page, 'student05');
  await page.goto('/payments?tab=premium');
  await page.getByRole('radio').nth(1).check({ force: true });
  await page.getByRole('button', { name: /^Toʻlash: 129.000/ }).click();
  await page.getByRole('button', { name: uz.payments.mock.PAID }).click();
  await expect(page.getByText(uz.payments.result.PAID)).toBeVisible();
  await page.goto('/payments?tab=premium');
  await expect(page.getByText(/^Premium .+ gacha faol/)).toBeVisible();
  await page.getByRole('button', { name: uz.premium.cancel }).click();
  await page.getByRole('dialog').getByRole('button', { name: uz.premium.cancel }).click();
  await expect(page.getByText(/kuni tugaydi/)).toBeVisible();
});

test('the tutor streams an answer marked as a demo, keeps the history and counts the limit', async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, 'student08');
  const button = page.getByRole('button', { name: uz.assistant.open });
  await button.click();
  const panel = page.getByRole('dialog', { name: uz.assistant.title });
  await expect(panel.getByText('20/20')).toBeVisible();
  const prompt = panel.getByRole('textbox', { name: uz.assistant.prompt });
  await prompt.fill('What is an article?');
  await prompt.press('Enter');
  await expect(panel.getByText('I have been to London.')).toBeVisible();
  await expect(panel.getByText(uz.common.demo, { exact: true })).toBeVisible();
  await expect(panel.getByText('19/20')).toBeVisible();
  await prompt.fill('test:fail');
  await prompt.press('Enter');
  await expect(panel.getByRole('alert').filter({ hasText: 'hisoblanmadi' })).toBeVisible();
  await expect(panel.getByText('19/20')).toBeVisible();
  await prompt.fill('test:refuse');
  await prompt.press('Enter');
  await expect(panel.getByRole('alert').filter({ hasText: 'javob bera olmayman' })).toBeVisible();
  await page.reload();
  await button.click();
  await expect(panel.getByText('What is an article?')).toBeVisible();
  await panel.getByRole('button', { name: uz.assistant.clear }).click();
  await expect(panel.getByText('What is an article?')).toHaveCount(0);
  expect(problems).toEqual([]);
  await prompt.fill('raqamim +998 90 123 45 67');
  await prompt.press('Enter');
  await expect(panel.getByRole('alert').filter({ hasText: 'telefon' })).toBeVisible();
});

test('a kids post waits for a teacher, then others like and comment on it', async ({ browser }) => {
  test.setTimeout(60_000);
  const writer = await person(browser, 'student01');
  const problems = watchConsole(writer);
  await writer.goto('/blog');
  const text = `My day ${Date.now().toString(36).replace(/\d/g, 'x')}`;
  const composer = writer.getByRole('textbox', { name: uz.blog.placeholder });
  await composer.fill('Menga yozing +998 90 111 22 33');
  await writer.getByRole('button', { name: uz.blog.publish }).click();
  await expect(writer.getByRole('alert').filter({ hasText: 'telefon' })).toBeVisible();
  await composer.fill(text);
  await writer.getByRole('button', { name: uz.blog.publish }).click();
  await expect(writer.getByText(uz.blog.held)).toBeVisible();
  const staff = await person(browser, 'admin', 'admin');
  await staff.goto('/admin/moderation');
  await staff.getByRole('listitem').filter({ hasText: text }).getByRole('button', { name: uz.admin.approve }).click();
  await expect(staff.getByText(text)).toHaveCount(0);
  const reader = await person(browser, 'student06');
  await reader.goto('/blog');
  const card = reader.getByRole('article').filter({ hasText: text });
  // Other students see a short name, never the surname.
  await expect(card).not.toContainText('Kitobova');
  await card.getByRole('button', { name: /^Yoqdi/ }).click();
  await expect(card.getByRole('button', { name: 'Yoqdi: 1' })).toBeVisible();
  await card.getByRole('button', { name: /^Izohlar/ }).click();
  const comment = card.getByRole('textbox');
  if (!(await comment.isVisible())) await card.getByRole('button', { name: uz.blog.showComments }).click();
  await comment.fill('Well done!');
  await card.getByRole('button', { name: uz.blog.send }).click();
  await expect(card.getByText('Well done!')).toBeVisible();
  await writer.goto('/blog?tab=mine');
  const own = writer.getByRole('article').filter({ hasText: text });
  await own.getByRole('button', { name: uz.blog.delete }).click();
  await writer.getByRole('dialog').getByRole('button', { name: uz.blog.delete }).click();
  await expect(writer.getByText(text)).toHaveCount(0);
  // The refused post answers with 409, which the browser itself prints.
  expect(problems.filter((line) => !line.includes('409'))).toEqual([]);
});

test('a picture that did not arrive leaves a clear place and comes back by itself', async ({ page }) => {
  await signIn(page, 'student10');
  await page.route('**/_next/image?*courses*', (route) => route.abort());
  await page.goto('/courses');
  await expect(page.getByText(uz.common.pictureMissing).first()).toBeVisible();
  await page.unroute('**/_next/image?*courses*');
  await expect(page.locator('main img[alt$="kursi rasmi"]').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(uz.common.pictureMissing)).toHaveCount(0);
});
