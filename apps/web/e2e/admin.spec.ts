import { call, expect, person, signIn, test, uz, watchConsole } from './helpers';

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

const NEW_PEOPLE = [
  { role: 'STUDENT', home: '/welcome' },
  { role: 'PARENT', home: '/family' },
  { role: 'TEACHER', home: '/admin' },
  { role: 'BRANCH_ADMIN', home: '/admin/desk' },
] as const;
for (const { role, home } of NEW_PEOPLE)
  test(`an administrator gives a login and a password: ${role}`, async ({ page, browser }) => {
    const problems = watchConsole(page);
    await signIn(page, 'admin', 'admin');
    await page.getByRole('link', { name: uz.admin.newAccount }).click();
    await expect(page).toHaveURL(/\/admin\/users\?new=1$/);
    const form = page.locator('main form').filter({ has: page.getByRole('button', { name: uz.admin.desk.open }) });
    await form.getByRole('button', { name: uz.admin.option[role], exact: true }).click();
    await form.getByLabel(uz.admin.field.surname).fill('Sinovov');
    await form.getByLabel(uz.admin.field.firstName, { exact: true }).fill('Hisob');
    // The offered login is replaced with an own one, and so is the password.
    const field = form.getByLabel(uz.admin.field.login, { exact: true });
    expect(await field.inputValue()).toMatch(/^[a-z]+\d+$/i);
    const login = `${role.toLowerCase()}.${Date.now()}`;
    await field.fill('student01');
    await form.getByLabel(uz.admin.field.password, { exact: true }).fill('qisqa');
    if (role === 'PARENT') await form.getByLabel(new RegExp(`^${uz.admin.childLogin}`)).fill('student01');
    const open = form.getByRole('button', { name: uz.admin.desk.open });
    await open.click();
    await expect(form.getByRole('status')).toHaveCount(0);
    await form.getByLabel(uz.admin.field.password, { exact: true }).fill('birinchi-parol-7');
    await open.click();
    await expect(form.getByText(uz.admin.rowProblem.LOGIN_TAKEN)).toBeVisible();
    await field.fill(login);
    await open.click();
    await expect(form.getByRole('listitem')).toHaveText(`${login}: birinchi-parol-7`);

    const guest = await (await browser.newContext()).newPage();
    await guest.goto('/login');
    const choice = guest.getByRole('button', { name: uz.login.role[role], exact: true });
    await expect(async () => {
      await choice.click();
      await expect(guest.getByText(uz.login.opens[role])).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await guest.getByLabel(uz.login.login).fill(login);
    await guest.getByLabel(uz.login.password, { exact: true }).fill('birinchi-parol-7');
    await guest.getByRole('button', { name: uz.login.submit, exact: true }).click();
    await expect(guest.getByText(uz.settings.passwordForced)).toBeVisible();
    // The handed-out password is known to two people, so it cannot stay.
    const change = async (next: string) => {
      await guest.getByLabel(uz.settings.passwordCurrent).fill('birinchi-parol-7');
      await guest.getByLabel(uz.settings.passwordNext, { exact: true }).fill(next);
      await guest.getByLabel(uz.settings.passwordRepeat).fill(next);
      await guest.getByRole('button', { name: uz.settings.passwordSave }).click();
    };
    await change('birinchi-parol-7');
    await expect(guest.getByText(uz.errors.SAME_PASSWORD)).toBeVisible();
    await change('ikkinchi-parol-8');
    await expect(guest.getByText(uz.settings.passwordForced)).toHaveCount(0);
    await expect(guest).toHaveURL(new RegExp(`${home}$`));
    if (role === 'PARENT') await expect(guest.getByText(uz.report.homework)).toBeVisible();
    expect(problems).toEqual([]);
  });

test('a lost account gets a new login and password; a branch administrator cannot make an equal', async ({ page, browser }) => {
  await signIn(page, 'manager', 'admin/desk');
  await page.goto('/admin/users');
  await page.getByText(uz.admin.newAccount, { exact: true }).click();
  await expect(page.getByRole('button', { name: uz.admin.option.TEACHER, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: uz.admin.option.BRANCH_ADMIN, exact: true })).toHaveCount(0);
  const { data } = await call(page, 'POST', '/api/admin/users', {
    users: [{ login: `x${Date.now()}`, surname: 'A', name: 'B', role: 'BRANCH_ADMIN', branchId: null, groupId: null }],
    dryRun: false,
  });
  expect(data).toEqual({ problems: ['NOT_ALLOWED'], accounts: [] });

  // A student of this test only: the demo students are busy in other tests.
  const lost = `eski.${Date.now()}`;
  await page.goto('/admin/desk');
  const desk = page.locator('main form').filter({ has: page.getByRole('button', { name: uz.admin.desk.open }) });
  await desk.getByLabel(uz.admin.field.surname).fill('Sinovov');
  await desk.getByLabel(uz.admin.field.firstName, { exact: true }).fill('Eski');
  await desk.getByLabel(uz.admin.field.login, { exact: true }).fill(lost);
  await desk.getByLabel(uz.admin.field.password, { exact: true }).fill('eski-parol-2026');
  await desk.getByRole('button', { name: uz.admin.desk.open }).click();
  await expect(desk.getByRole('listitem')).toHaveText(`${lost}: eski-parol-2026`);
  const old = await (await browser.newContext()).newPage();
  const enter = (name: string, password: string) =>
    old.request.post('/api/auth/login', { headers: { origin: 'http://localhost:3100' }, data: { login: name, password } }).then((answer) => answer.status());
  expect(await enter(lost, 'eski-parol-2026')).toBe(200);
  await old.goto('/welcome');
  await expect(old.getByText(uz.settings.passwordForced)).toBeVisible();

  await page.goto(`/admin/desk?q=${lost}`);
  await page.getByText(uz.admin.reset).click();
  const card = page.locator('main form').filter({ has: page.getByRole('button', { name: uz.admin.resetSave }) });
  const login = `yangi.${Date.now()}`;
  await card.getByLabel(uz.admin.field.login, { exact: true }).fill(login);
  await card.getByLabel(uz.admin.field.password, { exact: true }).fill('yangi-parol-2027');
  await card.getByRole('button', { name: uz.admin.resetSave }).click();
  await page.getByRole('button', { name: uz.admin.resetConfirm }).click();
  await expect(
    page
      .locator('main')
      .getByRole('listitem')
      .filter({ hasText: `${login}: yangi-parol-2027` }),
  ).toBeVisible();
  // The old device is signed out, and only the new pair opens the account.
  await old.reload();
  await expect(old).toHaveURL(/\/login/);
  expect(await enter(lost, 'yangi-parol-2027')).toBe(401);
  expect(await enter(login, 'eski-parol-2026')).toBe(401);
  expect(await enter(login, 'yangi-parol-2027')).toBe(200);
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
