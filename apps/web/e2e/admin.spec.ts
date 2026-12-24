import { expect, person, signIn, test, uz, watchConsole } from './helpers';

const PAGES = [
  '',
  '/desk',
  '/debts',
  '/timetable',
  '/data',
  '/users',
  '/groups',
  '/attendance',
  '/homework',
  '/orders',
  '/economy',
  '/moderation',
  '/broadcast',
  '/analytics',
  '/audit',
  '/content',
  '/contests',
  '/events',
  '/extra-classes',
  '/flags',
  '/payments',
  '/requests',
  '/seasons',
  '/data/products',
  '/data/products/new',
];
const HEADING = '<h1';

test('accounts are checked first; a new student gets a temporary password and must replace it', async ({ page, browser }) => {
  const problems = watchConsole(page);
  await signIn(page, 'admin', 'admin');
  await page.goto('/admin/users');
  await page.getByText(uz.admin.newUsers).click();
  const login = `e2e${Date.now()}`;
  const list = page.getByRole('textbox', { name: uz.admin.people });
  await list.fill('faqat-id');
  await page.getByRole('button', { name: uz.admin.checkRows }).click();
  await expect(page.getByText(/^1-qator: /)).toBeVisible();
  await list.fill(`${login}, Demo, Yangi`);
  await page.getByRole('button', { name: uz.admin.checkRows }).click();
  await expect(page.getByText(uz.admin.rowsReady.replace('{count}', '1'))).toBeVisible();
  await page.getByRole('button', { name: uz.admin.create }).click();
  const shown = await page.getByRole('status').filter({ hasText: login }).getByRole('listitem').textContent();
  const temporary = shown!.split(': ')[1]!;
  const student = await (await browser.newContext()).newPage();
  await student.goto('/login');
  await student.getByLabel(uz.login.login).fill(login);
  await student.getByLabel(uz.login.password, { exact: true }).fill(temporary);
  await student.getByRole('button', { name: uz.login.submit, exact: true }).click();
  await expect(student.getByText(uz.settings.passwordForced)).toBeVisible();
  await student.goto('/shop');
  await expect(student.getByText(uz.settings.passwordForced)).toBeVisible();
  const fresh = `yangi-${login}`;
  await student.getByLabel(uz.settings.passwordCurrent).fill(temporary);
  await student.getByLabel(uz.settings.passwordNext, { exact: true }).fill(fresh);
  await student.getByLabel(uz.settings.passwordRepeat).fill(fresh);
  await student.getByRole('button', { name: uz.settings.passwordSave }).click();
  await expect(student.getByRole('button', { name: uz.welcome.start })).toBeVisible();
  expect(problems).toEqual([]);
});

test('tables are edited with validation, and the change is in the audit log', async ({ page }) => {
  await signIn(page, 'admin', 'admin');
  await page.goto('/admin/data/branches/new');
  const name = `Sinov filiali ${Date.now()}`;
  await page.getByLabel(/^Nomi/).fill(name);
  await page.getByLabel(uz.admin.field.reminderDays).fill('1, 6, 11');
  await page.getByRole('button', { name: uz.admin.save }).click();
  await expect(page).toHaveURL(/\/admin\/data\/branches$/);
  await page.getByLabel(uz.admin.search).fill(name);
  await page.getByRole('button', { name: uz.admin.find }).click();
  await expect(page.getByRole('cell', { name })).toBeVisible();
  await page.goto('/admin/audit');
  await expect(page.getByRole('cell', { name: 'CREATE' }).first()).toBeVisible();
});

test('a section that is switched off leaves the menu and refuses calls', async ({ page, browser }) => {
  await signIn(page, 'admin', 'admin');
  const flag = (enabled: boolean) => page.request.put('/api/admin/flags', { headers: { origin: 'http://localhost:3100' }, data: { key: 'typing', enabled } });
  const off = await flag(false);
  expect(off.status(), await off.text()).toBe(200);
  const student = await (await browser.newContext()).newPage();
  await signIn(student, 'student07');
  await expect(student.locator('nav a[href="/typing"]')).toHaveCount(0);
  await student.goto('/typing');
  await expect(student).not.toHaveURL(/typing/);
  expect((await flag(true)).status()).toBe(200);
});

test('a teacher marks attendance and cannot open admin-only screens', async ({ page }) => {
  await signIn(page, 'teacher', 'admin');
  await page.goto('/admin/attendance');
  await page.locator('main li a').first().click();
  await expect(page).toHaveURL(/\/admin\/attendance\/.+/);
  for (const path of ['/admin/economy', '/admin/users', '/admin/data/branches', '/admin/audit', '/admin/flags', '/admin/payments']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin$/);
  }
  expect((await page.request.get('/api/admin/resources/branches?format=csv')).status()).toBeGreaterThanOrEqual(403);
});

test('a student cannot reach the staff panel', async ({ page, browser }) => {
  // The mark below is really on these pages for the people who may see them.
  const admin = await person(browser, 'admin', 'admin');
  expect(await (await admin.request.get('/admin/desk')).text()).toContain(HEADING);
  await signIn(page, 'student07');
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/dashboard$/);
  // The answer itself must not carry the page either: a redirect in the browser alone would hide, not protect.
  for (const path of PAGES) {
    const body = await (await page.request.get(`/admin${path}`, { maxRedirects: 0 })).text();
    expect.soft(body.includes(HEADING), `${path} is drawn for a student`).toBe(false);
  }
});
