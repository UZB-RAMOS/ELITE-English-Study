import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, fitsWidth, signIn, test, uz, watchConsole } from './helpers';

const WIDTHS = [360, 430, 768, 1024, 1440, 1920];
const LOOKS = [
  ['ELITE', 'LIGHT'],
  ['ESKI', 'DARK'],
  ['PIXEL', 'LIGHT'],
  ['NEON', 'DARK'],
] as const;
const CONTEST = '/contests/sample-speaking';
const VIDEO = '/contests/sample-video';

/** Every page of a role: no sideways scroll at six widths, no serious axe finding in four looks, a quiet console. */
const look = async (page: Page, name: string, path: string) => {
  const response = await page.goto(path);
  expect.soft(response!.status(), `${name} answers`).toBe(name === 'missing' ? 404 : 200);
  expect.soft(new URL(page.url()).pathname, `${name} stays where it is`).toBe(path.split('?')[0]);
  await expect(page.getByRole('status', { name: 'Yuklanmoqda' })).toHaveCount(0);
  await expect.soft(page.locator('h1'), `${name} has one main heading`).toHaveCount(1);
  // A page that was already on its way when its row turned out to be missing still answers 200.
  if (name !== 'missing') await expect.soft(page.getByRole('heading', { name: uz.common.notFound }), `${name} exists`).toHaveCount(0);
  // Code or a raw key on the page is a mistake that no other check would notice.
  expect.soft(await page.locator('body').innerText(), `${name} shows only words`).not.toMatch(/=>|\[object|undefined|\bNaN\b|\{\w+\}/);
  for (const [theme, mode] of LOOKS) {
    await page.evaluate(
      (value) => {
        Object.assign(document.documentElement.dataset, { theme: value[0], mode: value[1] });
      },
      [theme, mode] as const,
    );
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), `${theme} ${mode}`).toBe(mode.toLowerCase());
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      expect.soft(await fitsWidth(page), `${name} ${theme} ${width}px`).toBe(true);
      if ((width === 360 || width === 1440) && (theme === 'ELITE' || theme === 'NEON'))
        await page.screenshot({ path: `../../logs/shots/${name}-${theme}-${width}.png`, fullPage: true });
    }
    // A busy computer draws the new look late, and colours that are not drawn yet cannot be judged.
    await page.evaluate(async () => {
      for (let frame = 0; frame < 2; frame += 1) await new Promise(requestAnimationFrame);
      await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
    });
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target}`);
    expect.soft(serious, `${name} ${theme}`).toEqual([]);
  }
};
const visit = (title: string, login: string | null, home: string, pages: Record<string, string>) =>
  test(title, async ({ page }) => {
    test.setTimeout(400_000);
    const problems = watchConsole(page);
    // Everything stands in its place at once, so the pictures and the contrast check see the whole page. Motion has its own test.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (login) await signIn(page, login, home);
    for (const [name, path] of Object.entries(pages)) await look(page, name, path);
    expect(problems.filter((line) => !line.includes('/no-such-page'))).toEqual([]);
  });

visit('public pages', null, '', {
  home: '/',
  events: '/events',
  clubs: '/events?tab=clubs',
  contests: '/contests',
  contest: CONTEST,
  'contest-gallery': `${VIDEO}?tab=gallery`,
  'contest-results': `${VIDEO}?tab=results`,
  help: '/help',
  contact: '/contact',
  terms: '/terms',
  privacy: '/privacy',
  verify: '/verify/AAAAAAAAAAAA',
  login: '/login',
  missing: '/no-such-page',
});
visit('learning pages', 'student10', 'dashboard', {
  dashboard: '/dashboard',
  courses: '/courses',
  work: '/work',
  files: '/work?tab=files',
  portfolio: '/work?tab=portfolio',
  attendance: '/attendance',
  'extra-class': '/extra-class',
  practice: '/practice',
  flashcards: '/practice/flashcards',
  'section-words': '/practice/words',
  'section-listening': '/practice/listening',
  reading: '/practice/reading/the-school-garden',
  listening: '/practice/listening/at-the-library',
  speaking: '/practice/speaking/a-place-i-like',
  writing: '/practice/writing/an-invitation',
});
visit('play pages', 'student09', 'dashboard', {
  battle: '/battle',
  'battle-rating': '/battle?tab=rating&all=1',
  'battle-emotes': '/battle?tab=emotes',
  typing: '/typing',
  'typing-words': '/typing?tab=words',
  'typing-course': '/typing?tab=course',
  'typing-race': '/typing?tab=race',
  'grand-prix': '/typing/grand-prix',
  'grand-prix-rules': '/typing/grand-prix?tab=rules',
  games: '/games',
  'word-match': '/games/word-match',
  hangman: '/games/hangman',
  'spelling-bee': '/games/spelling-bee',
  'sentence-builder': '/games/sentence-builder',
  'word-guess': '/games/word-guess',
  'live-quiz': '/games/live-quiz',
});
visit('campus pages', 'student08', 'dashboard', {
  blog: '/blog',
  'blog-theme': '/blog?tab=theme',
  'contest-team': `${CONTEST}?tab=team`,
  'contest-work': `${VIDEO}?tab=work`,
  certificates: '/contests/certificates',
  leaderboard: '/leaderboard',
  season: '/leaderboard?tab=season',
  shop: '/shop',
  payments: '/payments',
  premium: '/payments?tab=premium',
  profile: '/profile',
  settings: '/settings',
});
visit('parent pages', 'parent', 'family', { family: '/family', 'parent-settings': '/settings' });
visit('panel and front desk', 'admin', 'admin', {
  admin: '/admin',
  desk: '/admin/desk',
  'desk-student': '/admin/desk?q=student07',
  'desk-found': '/admin/desk?q=a',
  debts: '/admin/debts',
  timetable: '/admin/timetable',
  data: '/admin/data',
});
visit('pages of a branch administrator', 'manager', 'admin/desk', { 'manager-panel': '/admin', 'manager-desk': '/admin/desk', 'manager-data': '/admin/data' });
visit('pages of a teacher', 'teacher', 'admin', { 'teacher-panel': '/admin', 'teacher-timetable': '/admin/timetable', 'teacher-data': '/admin/data' });
visit('staff pages', 'admin', 'admin', {
  users: '/admin/users',
  groups: '/admin/groups',
  'admin-attendance': '/admin/attendance',
  homework: '/admin/homework',
  orders: '/admin/orders',
  economy: '/admin/economy',
  moderation: '/admin/moderation',
  broadcast: '/admin/broadcast',
  analytics: '/admin/analytics',
  audit: '/admin/audit',
  content: '/admin/content',
  'admin-contests': '/admin/contests',
  'admin-events': '/admin/events',
  'admin-extra': '/admin/extra-classes',
  flags: '/admin/flags',
  'admin-payments': '/admin/payments',
  requests: '/admin/requests',
  seasons: '/admin/seasons',
  products: '/admin/data/products',
  'product-new': '/admin/data/products/new',
});
