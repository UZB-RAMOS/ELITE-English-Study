import { randomUUID } from 'node:crypto';
import { ACHIEVEMENTS, DEFAULT_LOADOUT, economyConfig as eco, equip } from '@voyage/shared';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  BOARDS,
  buyProduct,
  closeSeasons,
  completeTrioTask,
  getBalances,
  getHistory,
  getLoadouts,
  getMyRank,
  getPremium,
  getThemes,
  getTop,
  postLedger,
  remindPremium,
  saveLoadout,
  saveSeason,
  syncAchievements,
} from '../src';
import { open } from './world';

const { db, user, branch, titles } = open(inject('databaseUrl'));
afterAll(() => db.$disconnect());
const DAY = 86_400_000;
const pay = (userId: string, currency: 'COIN' | 'XP', amount: number) =>
  db.$transaction((tx) => postLedger(tx, { userId, currency, amount, reason: 'LESSON', key: randomUUID() }));
beforeAll(() => db.achievement.createMany({ data: ACHIEVEMENTS.map((item, order) => ({ ...item, order })) }));

describe('daily trio and streak', () => {
  const at = (day: string) => new Date(`${day}T10:00:00Z`);
  it('pays 5 coins for three tasks even when they finish together, and nothing twice', async () => {
    const { id } = await user();
    const all = () => Promise.all((['WORDS', 'PRACTICE', 'GAME'] as const).map((task) => completeTrioTask(db, id, task, eco, at('2026-12-19'))));
    await Promise.all([all(), all()]);
    expect((await getBalances(db, id)).COIN).toBe(5);
  });
  it('grows, uses a shield, then starts again', async () => {
    const { id } = await user();
    const play = (day: string) => completeTrioTask(db, id, 'WORDS', eco, at(day));
    expect(await play('2026-12-10')).toMatchObject({ coins: 1, streakCoins: 0 });
    expect(await play('2026-12-11')).toMatchObject({ coins: 1, streakCoins: 1 });
    await db.streakState.update({ where: { userId: id }, data: { shields: 1 } });
    await play('2026-12-13');
    expect(await db.streakState.findUnique({ where: { userId: id } })).toMatchObject({ count: 3, shields: 0, best: 3 });
    await play('2026-12-15');
    expect(await db.streakState.findUnique({ where: { userId: id } })).toMatchObject({ count: 1, best: 3 });
  });
});

describe('boards', () => {
  it('rank inside their circle; the earlier one wins a tie', async () => {
    const home = await branch();
    const [a, b, c, outsider] = [await user('STUDENT', home.id), await user('STUDENT', home.id), await user('STUDENT', home.id), await user()];
    // Other test files share the database, so these scores are far above anything they can reach.
    const top = 1_000_000;
    await pay(a.id, 'XP', top + 50);
    await pay(b.id, 'XP', top + 90);
    await pay(c.id, 'XP', top + 50);
    await pay(outsider.id, 'XP', top + 70);
    const scope = { branchId: home.id };
    expect((await getTop(db, 'BRANCH', scope)).map((row) => [row.userId, row.rank])).toEqual([
      [b.id, 1],
      [a.id, 2],
      [c.id, 3],
    ]);
    expect(await getMyRank(db, 'XP', {}, a.id)).toMatchObject({ score: top + 50, rank: 3 });
    expect(await getMyRank(db, 'BRANCH', scope, outsider.id)).toBeNull();
    for (const board of BOARDS) expect(Array.isArray(await getTop(db, board, { ...scope, groupId: 'x' }))).toBe(true);
  });
});

it('a season closes once, pays its places once and cannot overlap another one', async () => {
  const [a, b, admin, teacher] = [await user(), await user(), await user('SUPER_ADMIN'), await user('TEACHER')];
  const input = { ...titles('S'), startsAt: new Date(Date.now() - DAY), endsAt: new Date(Date.now() + DAY), prizes: [300, 200] };
  await expect(saveSeason(db, teacher, null, input)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  const id = await saveSeason(db, admin, null, input);
  await expect(saveSeason(db, admin, null, input)).rejects.toMatchObject({ code: 'TIME_CONFLICT' });
  await pay(a.id, 'XP', 5_000_000);
  await pay(b.id, 'XP', 6_000_000);
  expect(await closeSeasons(db)).toBe(0);
  const later = new Date(Date.now() + 2 * DAY);
  const closed = await Promise.all([closeSeasons(db, later), closeSeasons(db, later)]);
  expect(closed.sort()).toEqual([0, 1]);
  expect((await getBalances(db, b.id)).COIN).toBe(300);
  expect((await getBalances(db, a.id)).COIN).toBe(200);
  expect(await db.seasonResult.findFirst({ where: { seasonId: id, rank: 1 } })).toMatchObject({ userId: b.id, prize: 300 });
  expect(await db.notification.count({ where: { userId: b.id, type: 'SEASON' } })).toBe(1);
  await expect(saveSeason(db, admin, id, input)).rejects.toMatchObject({ code: 'INVALID_STATE' });
});

it('only owned items can be worn; a theme from the shop opens the theme', async () => {
  const { id } = await user();
  await pay(id, 'COIN', 200);
  const cap = await db.product.create({ data: { sku: 'fit-cap', kind: 'HERO_ITEM', slot: 'OUTFIT', ...titles('Cap'), art: 'fit-cap', price: 19 } });
  const look = equip(DEFAULT_LOADOUT, 'fit-cap');
  await expect(saveLoadout(db, id, look)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await buyProduct(db, { userId: id, productId: cap.id, requestKey: 'a' }, eco);
  await saveLoadout(db, id, look);
  expect((await getLoadouts(db, [id])).get(id)).toEqual(look);
  const neon = await db.product.create({ data: { sku: 'theme-neon', kind: 'STYLE', ...titles('Neon'), art: 'theme-neon', price: 90 } });
  expect(await getThemes(db, id)).toEqual(['ELITE', 'ESKI']);
  await buyProduct(db, { userId: id, productId: neon.id, requestKey: 'b' }, eco);
  expect(await getThemes(db, id)).toContain('NEON');
  await expect(buyProduct(db, { userId: id, productId: neon.id, requestKey: 'c' }, eco)).rejects.toMatchObject({ code: 'ALREADY_OWNED' });
});

it('premium items come off when the subscription ends', async () => {
  const { id } = await user();
  const look = { ...DEFAULT_LOADOUT, outfitSkus: ['fit-star-cape'], frameSku: 'frame-laurel' };
  await expect(saveLoadout(db, id, look)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await db.subscription.create({ data: { userId: id, activeUntil: new Date(Date.now() + 2 * DAY) } });
  await saveLoadout(db, id, look);
  expect((await getLoadouts(db, [id])).get(id)).toEqual(look);
  await remindPremium(db);
  await remindPremium(db);
  expect(await db.notification.count({ where: { userId: id } })).toBe(1);
  await db.subscription.update({ where: { userId: id }, data: { activeUntil: new Date(Date.now() - 1) } });
  expect((await getLoadouts(db, [id])).get(id)).toEqual(DEFAULT_LOADOUT);
  expect(await getPremium(db, id)).toMatchObject({ active: false });
});

it('the history covers one Tashkent month and names the reason', async () => {
  const { id } = await user();
  await db.wallet.create({ data: { userId: id, currency: 'COIN', balance: 12 } });
  await db.ledgerEntry.createMany({
    data: [
      { userId: id, currency: 'COIN', amount: 7, reason: 'LESSON', key: randomUUID(), createdAt: new Date('2026-11-30T18:59:59Z') },
      { userId: id, currency: 'COIN', amount: 5, reason: 'LESSON', key: randomUUID(), createdAt: new Date('2026-11-30T19:00:00Z') },
    ],
  });
  expect(await getHistory(db, id, 'COIN', '2026-12', 'uz')).toMatchObject({ total: 5, entries: [{ amount: 5, reason: 'LESSON' }] });
  expect((await getHistory(db, id, 'COIN', '2026-11', 'en')).total).toBe(7);
});

it('badges are granted once when the target is reached', async () => {
  const { id } = await user();
  await db.streakState.create({ data: { userId: id, best: 8 } });
  const first = await syncAchievements(db, id);
  expect(first.filter((item) => item.fresh).map((item) => item.key)).toEqual(['streak-week']);
  expect(first.find((item) => item.key === 'streak-month')).toMatchObject({ value: 8, target: 30, done: false });
  expect((await syncAchievements(db, id)).find((item) => item.key === 'streak-week')).toMatchObject({ done: true, fresh: false });
  expect(await db.userAchievement.count({ where: { userId: id } })).toBe(1);
});
