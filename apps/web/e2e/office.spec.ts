import { call, expect, person, signIn, test, uz, watchConsole } from './helpers';

const desk = uz.admin.desk;

test('the front desk opens an account, takes the first payment and hands over a receipt', async ({ page }) => {
  const problems = watchConsole(page);
  // A branch administrator starts at the reception.
  await signIn(page, 'manager', 'admin/desk');
  const form = page.locator('main form').filter({ has: page.getByRole('button', { name: desk.open }) });
  const login = await form.getByLabel(uz.admin.field.login, { exact: true }).inputValue();
  expect(login).toMatch(/^EL\d{4,}$/);
  const surname = `Sinovov${Date.now() % 1_000_000}`;
  const phone = `90${String(Date.now()).slice(-7)}`;
  await form.getByLabel(uz.admin.field.surname).fill(surname);
  await form.getByLabel(uz.admin.field.firstName, { exact: true }).fill('Yangi');
  await form.getByLabel(/^Telefon/).fill(phone);
  await form.getByLabel(uz.admin.field.groupId).selectOption({ index: 1 });
  // The password is ready, and a button makes another one.
  const password = form.getByLabel(uz.admin.field.password, { exact: true });
  const ready = await password.inputValue();
  expect(ready).toMatch(/^\S{10}$/);
  await form.getByRole('button', { name: uz.admin.otherPassword }).click();
  await expect(password).not.toHaveValue(ready);
  await form.getByRole('button', { name: desk.open }).click();
  await expect(form.getByRole('status').filter({ hasText: login })).toContainText(/: \S{8,}/);
  // The next ID waits in the form already.
  await expect(form.getByLabel(uz.admin.field.login, { exact: true })).not.toHaveValue(login);

  await form.getByRole('link', { name: desk.toCard }).click();
  await expect(page.getByRole('heading', { level: 2, name: `${surname} Yangi` })).toBeVisible();
  await expect(page.getByRole('link', { name: `+998${phone}` })).toBeVisible();
  const amount = page.getByLabel(uz.payments.amount);
  expect(Number(await amount.inputValue())).toBeGreaterThan(0);
  await page.getByRole('button', { name: desk.take }).click();
  await expect(page.getByText(desk.taken)).toBeVisible();
  await expect(page.getByText(desk.settled)).toBeVisible();
  const receipt = page.getByRole('link', { name: desk.receipt.replace('{number}', '').trim() }).first();
  const file = await page.request.get((await receipt.getAttribute('href'))!);
  expect(file.status()).toBe(200);
  expect(file.headers()['content-type']).toContain('pdf');

  // Found again by the phone number and by the words of the name in the other order, while typing.
  const search = page.locator('main').getByRole('searchbox', { name: desk.search });
  for (const text of [phone, `yangi ${surname}`]) {
    await search.fill(text);
    await expect(page).toHaveURL(new RegExp(`q=${text.split(' ')[0]}`));
    await expect(page.getByRole('heading', { level: 2, name: `${surname} Yangi` })).toBeVisible();
  }
  await search.fill('bunday-odam-yoq');
  await expect(page.getByText(desk.nobody.replace('{text}', 'bunday-odam-yoq'))).toBeVisible();
  expect(problems).toEqual([]);
});

test('a debtor is reminded once a day and sees the sum', async ({ page, browser }) => {
  await signIn(page, 'admin', 'admin');
  await page.goto('/admin/debts');
  const row = page.getByRole('row').filter({ hasText: 'student08' });
  await row.getByRole('button', { name: uz.admin.debt.remind }).click();
  await expect(page.getByText(uz.admin.debt.reminded)).toBeVisible();
  await row.getByRole('button', { name: uz.admin.debt.remind }).click();
  await expect(row.getByRole('alert')).toHaveText(uz.errors.ALREADY_DONE);
  const list = await page.request.get('/api/admin/debts');
  expect(await list.text()).toContain('student08');
  const student = await person(browser, 'student08');
  await student.getByRole('button', { name: new RegExp(uz.notify.title) }).click();
  await expect(
    student
      .getByRole('dialog')
      .getByText(/600\s000/)
      .first(),
  ).toBeVisible();
});

test('a lesson moves to a free hour, a busy hour is refused and the group is told', async ({ page, browser }) => {
  await signIn(page, 'admin', 'admin');
  await page.goto('/admin/timetable');
  await page.getByRole('link', { name: uz.admin.timetable.next }).click();
  await expect(page).toHaveURL(/week=/);
  const move = page.getByRole('button', { name: /^Koʻchirish A1-2/ }).first();
  await move.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading')).toHaveText(uz.admin.timetable.moveTitle.replace('{group}', 'A1-2'));
  await dialog.getByLabel(uz.admin.timetable.time).fill('08:15');
  await dialog.getByRole('button', { name: uz.admin.timetable.move }).click();
  await expect(page.getByText(uz.admin.timetable.moved)).toBeVisible();
  await expect(page.locator('main').getByText('08:15–09:45')).toBeVisible();
  // The second lesson of the same group cannot stand on the first one.
  const day = await page.locator('main section').filter({ hasText: '08:15' }).getByRole('heading').textContent();
  const other = page.getByRole('button', { name: /^Koʻchirish A1-2, 17:00/ }).first();
  await other.click();
  const [, date, month] = day!.match(/(\d\d)\.(\d\d)/)!;
  const year = (await dialog.getByLabel(uz.admin.day).inputValue()).slice(0, 4);
  await dialog.getByLabel(uz.admin.day).fill(`${year}-${month}-${date}`);
  await dialog.getByLabel(uz.admin.timetable.time).fill('08:30');
  await dialog.getByRole('button', { name: uz.admin.timetable.move }).click();
  await expect(dialog.getByRole('alert')).toHaveText(uz.errors.TIME_CONFLICT);
  const student = await person(browser, 'student10');
  await student.getByRole('button', { name: new RegExp(uz.notify.title) }).click();
  await expect(student.getByRole('dialog').getByText(uz.notify.text.LESSON_MOVED.title)).toBeVisible();
});

test('money and the desk are closed to teachers and students', async ({ page, browser }) => {
  await signIn(page, 'teacher', 'admin');
  await expect(page.locator('nav a[href="/admin/desk"]')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('soʻm');
  for (const path of ['/admin/desk', '/admin/debts', '/admin/analytics']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin$/);
  }
  await page.goto('/admin/timetable');
  await expect(page.getByRole('button', { name: /^Koʻchirish/ })).toHaveCount(0);
  const student = await person(browser, 'student06');
  for (const who of [page, student]) {
    expect((await call(who, 'POST', '/api/admin/debts', { userId: null })).status).toBe(403);
    expect((await who.request.get('/api/admin/debts')).status()).toBe(403);
    expect((await call(who, 'PUT', '/api/admin/sessions/any', { day: '2030-01-01', time: '10:00' })).status).toBe(403);
  }
});

test('the menu of the staff folds its groups, and a phone has the desk under the thumb', async ({ page }) => {
  await signIn(page, 'admin', 'admin');
  const menu = page.getByRole('navigation', { name: uz.common.menu }).first();
  const audit = menu.getByRole('link', { name: uz.admin.screen.audit });
  await expect(audit).toBeHidden();
  await menu.getByRole('button', { name: uz.admin.section.system }).click();
  await audit.click();
  await expect(page).toHaveURL(/\/admin\/audit$/);
  // The group of the open page stays open after a reload, and its link is in sight.
  await page.reload();
  await expect(audit).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });
  const bar = page.getByRole('navigation', { name: uz.common.menu }).last();
  await bar.getByRole('link', { name: uz.admin.short.desk }).click();
  await expect(page).toHaveURL(/\/admin\/desk$/);
  await bar.getByRole('button', { name: uz.common.more }).click();
  await page.getByRole('dialog').getByRole('link', { name: uz.admin.screen.debts }).click();
  await expect(page).toHaveURL(/\/admin\/debts$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a chart is read with the arrow keys', async ({ page }) => {
  await signIn(page, 'admin', 'admin');
  const chart = page.getByRole('img', { name: new RegExp(uz.admin.panel.incomeChart) });
  await chart.focus();
  await page.keyboard.press('ArrowLeft');
  const before = await chart.getAttribute('aria-label');
  await page.keyboard.press('ArrowRight');
  await expect(chart).not.toHaveAttribute('aria-label', before!);
  await expect(chart).toContainText('soʻm');
});
