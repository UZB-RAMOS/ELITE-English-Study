import { afterAll, expect, inject, test } from 'vitest';
import {
  claimDeliveries,
  createDb,
  createTelegramToken,
  getBalances,
  hasChannelReward,
  linkTelegram,
  notify,
  payChannelReward,
  releaseDeliveries,
  saveChannelPost,
  unlinkTelegram,
  spendTelegramToken,
} from '../src';

const db = createDb(inject('databaseUrl'));
afterAll(() => db.$disconnect());
let count = 0;
const person = () => {
  count += 1;
  const login = `tg-${count}`;
  return db.user.create({ data: { login, loginKey: login, passwordHash: '-', surname: 'Demo', name: login, nameKey: login, publicName: login } });
};

test('a link token works once, never as a login token, and not after it expires', async () => {
  const { id } = await person();
  const token = await createTelegramToken(db, id, 'link');
  expect(token).toMatch(/^[\w-]{32}$/);
  expect(await spendTelegramToken(db, token, 'login')).toBeNull();
  expect(await linkTelegram(db, token, '1001')).toMatchObject({ state: 'LINKED' });
  expect(await linkTelegram(db, token, '1002')).toEqual({ state: 'EXPIRED' });
  const old = await createTelegramToken(db, id, 'login', new Date(Date.now() - 3_600_000));
  expect(await spendTelegramToken(db, old, 'login')).toBeNull();
  expect(await db.telegramLink.count({ where: { tokenHash: token } })).toBe(0);
});

test('one Telegram account cannot serve two school accounts', async () => {
  const [first, second] = [await person(), await person()];
  await linkTelegram(db, await createTelegramToken(db, first.id, 'link'), '2001');
  expect(await linkTelegram(db, await createTelegramToken(db, second.id, 'link'), '2001')).toEqual({ state: 'TAKEN' });
  await unlinkTelegram(db, first.id);
  expect(await linkTelegram(db, await createTelegramToken(db, second.id, 'link'), '2001')).toMatchObject({ state: 'LINKED' });
});

test('each notification is claimed once, and a released one is claimed again', async () => {
  const [linked, plain] = [await person(), await person()];
  await linkTelegram(db, await createTelegramToken(db, linked.id, 'link'), '3001');
  for (const userId of [linked.id, plain.id]) await notify(db, { userId, type: 'BROADCAST', params: { title: 'A', text: 'B' } });
  const batches = await Promise.all([claimDeliveries(db), claimDeliveries(db)]);
  const claimed = batches.flat().filter((row) => row.telegramId === '3001');
  expect(claimed).toHaveLength(1);
  expect(claimed[0]).toMatchObject({ type: 'BROADCAST', params: { title: 'A', text: 'B' }, locale: 'uz' });
  await releaseDeliveries(db, [claimed[0]!.id]);
  expect((await claimDeliveries(db)).map((row) => row.id)).toEqual([claimed[0]!.id]);
});

test('the channel reward is paid once even when asked twice at the same time', async () => {
  const { id } = await person();
  const results = await Promise.allSettled([payChannelReward(db, id, 30), payChannelReward(db, id, 30)]);
  expect(results.filter((row) => row.status === 'fulfilled')).toHaveLength(1);
  expect((await getBalances(db, id)).COIN).toBe(30);
  expect(await hasChannelReward(db, id)).toBe(true);
});

test('channel posts keep the latest twenty, and an edit replaces the text', async () => {
  for (let i = 1; i <= 22; i += 1) await saveChannelPost(db, { messageId: i, text: `post ${i}`, postedAt: new Date() });
  await saveChannelPost(db, { messageId: 22, text: 'edited', postedAt: new Date() });
  const posts = await db.channelPost.findMany({ orderBy: { messageId: 'desc' } });
  expect(posts).toHaveLength(20);
  expect(posts[0]!.text).toBe('edited');
});
