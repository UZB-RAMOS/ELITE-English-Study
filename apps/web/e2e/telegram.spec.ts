import type { APIRequestContext } from '@playwright/test';
import { webhookSecret } from '../lib/telegram-secret';
import { expect, signIn, test, watchConsole } from './helpers';

const FAKE = 'http://127.0.0.1:4199/calls';
const update = (request: APIRequestContext, data: object, secret = webhookSecret(process.env.SESSION_SECRET!)) =>
  request.post('/api/telegram/webhook', { data, headers: { 'X-Telegram-Bot-Api-Secret-Token': secret } });
const write = (request: APIRequestContext, from: number, text: string) =>
  update(request, { update_id: 1, message: { message_id: 1, from: { id: from }, chat: { id: from, type: 'private' }, text } });
const sent = async (request: APIRequestContext, chat: number) =>
  ((await (await request.get(FAKE)).json()) as { method: string; body: { chat_id?: string; text?: string } }[])
    .filter((call) => call.method === 'sendMessage' && call.body.chat_id === String(chat))
    .map((call) => call.body.text!);

test('a student links Telegram, gets messages there, earns the channel reward once and signs in without a password', async ({ page, browser }) => {
  const problems = watchConsole(page);
  const bot = page.request;
  await signIn(page, 'student09');
  const banner = page.getByRole('complementary', { name: 'Telegram' });
  await banner.getByRole('button', { name: 'Bogʻlash' }).click();
  const link = new URL((await banner.getByRole('link', { name: 'Telegramni ochish' }).getAttribute('href'))!);
  expect(link.origin + link.pathname).toBe('https://t.me/voyage_demo_bot');
  const token = link.searchParams.get('start')!;
  expect((await update(bot, {}, 'wrong')).status()).toBe(401);
  await write(bot, 777001, `/start ${token}`);
  await write(bot, 777002, `/start ${token}`);
  expect((await sent(bot, 777001))[0]).toContain('hisobingiz bogʻlandi');
  expect((await sent(bot, 777002))[0]).toContain('Havola eskirgan');

  await update(bot, { update_id: 2, channel_post: { message_id: 5, date: 1_790_000_000, chat: { username: 'voyage_demo' }, text: 'Kanaldagi yangi post' } });
  await update(bot, { update_id: 3, channel_post: { message_id: 6, date: 1_790_000_000, chat: { username: 'someone_else' }, text: 'Begona post' } });
  await page.reload();
  await expect(banner).toHaveCount(0);
  await expect(page.getByText('Kanaldagi yangi post')).toBeVisible();
  await expect(page.getByText('Begona post')).toHaveCount(0);
  await page.getByRole('button', { name: 'Qoʻshildim, tekshirish' }).click();
  await expect(page.getByRole('button', { name: 'Qoʻshildim, tekshirish' })).toHaveCount(0);
  const again = await page.request.post('/api/me/telegram/channel', { headers: { Origin: 'http://localhost:3100' } });
  expect((await again.json()).error.code).toBe('ALREADY_DONE');

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, 'admin', 'admin');
  const text = `Telegram sinovi ${Date.now()}`;
  const answer = await admin.request.post('/api/admin/broadcast', {
    headers: { Origin: 'http://localhost:3100' },
    data: { type: 'BROADCAST', branchId: null, groupId: null, title: 'Eʼlon', text, href: '/events' },
  });
  expect(answer.ok()).toBe(true);
  await expect
    .poll(async () => (await sent(bot, 777001)).filter((message) => message.includes(text)), { timeout: 25_000 })
    .toEqual([`Eʼlon\n${text}\nhttp://localhost:3100/events`]);

  await write(bot, 777001, '/login');
  const address = (await sent(bot, 777001)).at(-1)!.split('\n').at(-1)!;
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(address);
  await phone.getByRole('button', { name: 'Hisobimga kirish' }).click();
  await expect(phone).toHaveURL(/\/dashboard$/);
  const second = await (await browser.newContext()).newPage();
  await second.goto(address);
  await second.getByRole('button', { name: 'Hisobimga kirish' }).click();
  await expect(second.getByRole('alert').filter({ hasText: 'Muddat tugagan' })).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Telegramdan uzish' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Telegramdan uzish' }).click();
  await expect(page.getByRole('button', { name: 'Bogʻlash' })).toBeVisible();
  await write(bot, 777001, '/login');
  expect((await sent(bot, 777001)).at(-1)).toContain('hali hisobga bogʻlanmagan');
  expect(problems).toEqual([]);
});
