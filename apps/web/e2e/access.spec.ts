import { call, expect, person, signIn, test, uz } from './helpers';

/** Object-level rules over HTTP. The same rules are tested function by function in packages/db/test. */
test('nobody reads or changes what belongs to another person', async ({ browser, request }) => {
  const [student, other, teacher, parent] = await Promise.all([
    person(browser, 'student01'),
    person(browser, 'student10'),
    person(browser, 'teacher2', 'admin'),
    person(browser, 'parent', 'family'),
  ]);
  const { id, surname } = (await (await student.request.get('/api/me/data')).json()) as { id: string; surname: string };
  expect(id).toBeTruthy();
  // teacher2 leads another group: no card, no reset, no level change.
  // The page streams, so its status is sent before the check; what counts is that the answer names nobody.
  // Many at once, because an answer that broke off half-way did so only now and then.
  const cards = await Promise.all(Array.from({ length: 12 }, async () => (await teacher.request.get(`/admin/students/${id}`, { timeout: 15_000 })).text()));
  for (const card of cards) {
    expect(card).toContain('</html>');
    expect(card).not.toContain(surname);
    expect(card).not.toContain('student01');
  }
  await teacher.goto(`/admin/students/${id}`);
  await expect(teacher.getByRole('heading', { name: uz.common.notFound })).toBeVisible();
  expect((await call(teacher, 'POST', `/api/admin/students/${id}/placement`, { action: 'skip', cefr: 'A1' })).status).toBeGreaterThanOrEqual(403);
  // Students and parents have no staff calls at all.
  for (const page of [other, parent]) {
    expect((await call(page, 'GET', '/api/admin/resources/products?format=csv')).status).toBeGreaterThanOrEqual(403);
    expect(
      (await call(page, 'POST', '/api/admin/broadcast', { type: 'BROADCAST', branchId: null, groupId: null, title: 'x', text: 'x', href: null })).status,
    ).toBe(403);
  }
  // Without a session everything private answers 401.
  for (const path of ['/api/me/data', '/api/me/history', '/api/assistant', '/api/me/notifications']) expect((await request.get(path)).status(), path).toBe(401);
  // A call from a foreign site is refused even with a good cookie.
  const foreign = await student.request.patch('/api/me/preferences', { headers: { origin: 'https://example.org' }, data: { mode: 'DARK' } });
  expect(foreign.status()).toBe(403);
});

test('security headers are set and private pages are not cached or indexed', async ({ page }) => {
  await signIn(page, 'student10');
  const response = await page.request.get('/dashboard');
  const headers = response.headers();
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBeTruthy();
  expect(headers['cache-control']).toMatch(/no-store|private/);
  expect(await response.text()).toMatch(/<meta name="robots" content="noindex/);
  const cookie = (await page.context().cookies()).find((item) => item.name.includes('session'))!;
  expect([cookie.httpOnly, cookie.sameSite]).toEqual([true, 'Lax']);
});

test('many wrong passwords lock the sign-in for a while', async ({ request }) => {
  const statuses: number[] = [];
  for (let attempt = 0; attempt < 12; attempt += 1)
    statuses.push(
      (
        await request.post('/api/auth/login', {
          headers: { origin: 'http://localhost:3100' },
          data: { login: 'nobody-here', password: `wrong-${attempt}-password` },
        })
      ).status(),
    );
  expect(statuses[0]).toBe(401);
  expect(statuses.at(-1)).toBe(429);
});
