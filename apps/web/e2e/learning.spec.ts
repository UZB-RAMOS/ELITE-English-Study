import { call, expect, person, signIn, test, uz, watchConsole } from './helpers';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('a new student takes the placement test, gets a level and starts to learn', async ({ page }) => {
  test.setTimeout(90_000);
  const problems = watchConsole(page);
  await signIn(page, 'student12', 'welcome');
  // The rest of the site waits for the test.
  await page.goto('/shop');
  await expect(page).toHaveURL(/\/welcome$/);
  await page.getByRole('button', { name: uz.welcome.start }).click();
  for (let number = 1; number <= 25; number += 1) {
    await expect(page.getByText(`${number}/25-savol`)).toBeVisible();
    await page.getByRole('radio').first().check({ force: true });
    await page.getByRole('button', { name: uz.welcome.next }).click();
    if (number === 3) {
      await expect(page.getByText('4/25-savol')).toBeVisible();
      await page.reload();
    }
  }
  await expect(page.getByRole('heading', { name: /^Darajangiz: / })).toBeVisible();
  await page.getByRole('link', { name: uz.welcome.go }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(problems).toEqual([]);
});

test('a lesson opens its quiz, the server marks it and explains the answers', async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, 'student07');
  await page.goto('/courses');
  await page.locator('main a[href^="/courses/"]').first().click();
  await expect(page).toHaveURL(/\/courses\/.+/);
  await expect(page.locator('main a[href^="/lessons/"]').first()).toBeVisible();
  await page.locator('main a[href^="/lessons/"]').first().click();
  await expect(page).toHaveURL(/\/lessons\//);
  // The test opens only after the material was seen, and the server keeps that count.
  await page.goto(page.url().split('?')[0]!);
  for (const name of [uz.lesson.tab.THEORY, uz.lesson.tab.MATERIALS, uz.lesson.tab.AUDIO]) {
    const tab = page.getByRole('tab', { name, exact: true });
    if (await tab.isVisible()) await tab.click();
  }
  await page.getByRole('tab', { name: uz.lesson.tab.QUIZ, exact: true }).click();
  await page.getByRole('button', { name: uz.quiz.start }).click();
  const counter = page.getByText(/^\d+\/\d+-savol$/);
  const total = Number((await counter.textContent())!.match(/\/(\d+)/)![1]);
  for (let number = 1; number <= total; number += 1) {
    await expect(page.getByText(`${number}/${total}-savol`)).toBeVisible();
    const written = page.getByLabel(uz.quiz.answer);
    const pool = page.getByRole('list', { name: uz.quiz.pool });
    if (await written.isVisible()) await written.fill('hello');
    else if (await pool.isVisible()) for (const word of await pool.getByRole('button').all()) await word.click();
    else await page.locator('main fieldset label').first().click();
    if (number < total) await page.getByRole('button', { name: uz.quiz.next, exact: true }).click();
  }
  await page.getByRole('button', { name: uz.quiz.submit }).click();
  await expect(page.getByText(new RegExp(`^${total} tadan \\d+ ta toʻgʻri`))).toBeVisible();
  expect(problems).toEqual([]);
});

test('a locked lesson names the lesson that opens it', async ({ page }) => {
  await signIn(page, 'student07');
  await page.goto('/courses');
  await page.locator('main a[href^="/courses/"]').first().click();
  await expect(page).toHaveURL(/\/courses\/.+/);
  await expect(page.locator('main a[href^="/lessons/"]').first()).toBeVisible();
  const last = (await page.locator('main a[href^="/lessons/"]').last().getAttribute('href'))!;
  await page.goto(last);
  await expect(page.getByRole('heading', { name: uz.lesson.locked })).toBeVisible();
  await expect(page.getByRole('link', { name: uz.lesson.goPrevious })).toBeVisible();
});

test('homework goes to the teacher, the file stays private and the grade comes back', async ({ page, browser }) => {
  test.setTimeout(60_000);
  await signIn(page, 'student06');
  await page.goto('/courses');
  await page.locator('main a[href^="/courses/"]').first().click();
  await expect(page).toHaveURL(/\/courses\/.+/);
  await expect(page.locator('main a[href^="/lessons/"]').first()).toBeVisible();
  // The first lesson of the course with an upload that is already open.
  const lessons = await page.locator('main a[href^="/lessons/"]').evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
  for (const href of lessons) {
    await page.goto(`${href}?tab=upload`);
    await expect(
      page
        .getByRole('tab')
        .or(page.getByRole('heading', { name: uz.lesson.locked }))
        .first(),
    ).toBeVisible();
    if (await page.getByLabel(uz.upload.note).first().isVisible()) break;
  }
  const form = page
    .locator('form')
    .filter({ has: page.getByLabel(uz.upload.note) })
    .first();
  const text = `My homework ${Date.now()}`;
  await form.getByLabel(uz.upload.note).fill(text);
  await form.getByLabel(uz.upload.file).setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  const send = form.getByRole('button', { name: new RegExp(`${uz.upload.send}|${uz.upload.resend}`) });
  await send.click();
  await expect(form.getByRole('alert')).toContainText('Bu turdagi fayl');
  await form.getByLabel(uz.upload.file).setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: PNG });
  await send.click();
  const link = page.getByRole('link', { name: 'x.png' }).first();
  await expect(link).toBeVisible();
  const href = (await link.getAttribute('href'))!;
  expect((await page.request.get(href)).status()).toBe(200);
  // Without the signature, and for a stranger, the file does not exist.
  const bare = href.split('?')[0]!;
  const other = await person(browser, 'student07');
  expect((await other.request.get(bare)).status()).toBe(404);
  const guest = await (await browser.newContext()).newPage();
  expect((await guest.request.get(bare)).status()).toBe(404);

  const teacher = await person(browser, 'admin', 'admin');
  await teacher.goto('/admin/homework');
  await expect(teacher.getByText(text)).toBeVisible();
});

test('flashcards answer from the keyboard and end with a reward', async ({ page }) => {
  test.setTimeout(60_000);
  const problems = watchConsole(page);
  await signIn(page, 'student11');
  await page.goto('/practice/flashcards');
  const count = page.getByText(/^\d+\/\d+-kartochka$/);
  const [, from, total] = (await count.textContent())!.match(/(\d+)\/(\d+)/)!;
  for (let number = Number(from); number <= Number(total); number += 1) {
    await expect(page.getByText(`${number}/${total}-kartochka`)).toBeVisible();
    await page.keyboard.press(' ');
    await expect(page.getByRole('button', { name: uz.cards.answer.KNOW, exact: true })).toBeVisible();
    await page.keyboard.press(number % 3 ? '1' : '3');
  }
  await expect(page.getByRole('heading', { name: uz.cards.finished })).toBeVisible();
  await expect(page.getByText(/^\+\d+ XP, \+\d+ COIN$/)).toBeVisible();
  expect(problems).toEqual([]);
});

test('a student records a voice after consent; only the own teachers may hear it', async ({ browser }) => {
  test.setTimeout(60_000);
  const student = await person(browser, 'student05', 'dashboard', ['microphone']);
  await student.goto('/practice/speaking/a-place-i-like');
  const record = student.getByRole('button', { name: uz.practice.record });
  await expect(record).toBeDisabled();
  await student.getByRole('checkbox').check();
  await record.click();
  await expect(student.getByText(/^Yozilmoqda: [2-9]/)).toBeVisible({ timeout: 10_000 });
  await student.getByRole('button', { name: uz.practice.stop }).click();
  await expect(student.getByText(uz.practice.listenBack)).toBeVisible();
  await student.getByRole('button', { name: uz.practice.sendVoice }).click();
  await expect(student.getByText(uz.practice.waiting)).toBeVisible();
  const source = await student.locator('main audio').last().getAttribute('src');
  expect((await student.request.get(source!)).status()).toBe(200);
  const part = await student.request.get(source!, { headers: { range: 'bytes=0-99' } });
  expect([part.status(), (await part.body()).length]).toEqual([206, 100]);
  const stranger = await person(browser, 'student07');
  expect((await stranger.request.get(source!.split('?')[0]!)).status()).toBe(404);
});

test('a question is checked on the server: a forged listening answer earns nothing twice', async ({ page }) => {
  await signIn(page, 'student10');
  await page.goto('/practice/listening/at-the-library');
  const forms = page.locator('main fieldset');
  const check = page.getByRole('button', { name: uz.practice.check });
  await expect(async () => {
    for (const form of await forms.all()) await form.locator('label').first().click();
    await expect(check).toBeEnabled({ timeout: 500 });
  }).toPass();
  await check.click();
  await expect(page.getByText(/^Natija: \d+%/)).toBeVisible();
  expect((await call(page, 'POST', '/api/practice/listening', { exerciseId: 'nothing', answers: {}, percent: 100 })).status).toBeGreaterThanOrEqual(400);
});
