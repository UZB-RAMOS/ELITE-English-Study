import { randomUUID } from 'node:crypto';
import { economyConfig as eco, type Keystroke } from '@voyage/shared';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { finishRun, getBalances, getGhost, getPrixStage, getPrixTable, getTypingTop, prepareRun, type TypingRun } from '../src';
import { open } from './world';

const { db, user } = open(inject('databaseUrl'));
afterAll(() => db.$disconnect());
const TEXT = 'the train leaves the old station and crosses a long bridge';
beforeAll(async () => {
  const text = (mode: 'RACE' | 'STORY' | 'WORDS' | 'PHRASES' | 'DICTATION' | 'GRAND_PRIX', key: string, body = TEXT) => ({ mode, locale: 'en', key, body });
  await db.typingText.createMany({
    data: [
      text('RACE', 'pool'),
      text('GRAND_PRIX', 'pool'),
      text('STORY', 'library'),
      text('WORDS', 'A1', 'sun moon star'),
      text('PHRASES', 'friends', 'How are you today?\nI have a new book.'),
      { ...text('DICTATION', 'A1'), audioKey: '/audio/typing/dictation-01.wav' },
    ],
  });
});
/** Human-like rhythm: intervals vary around the average. */
const human = (text: string, average: number): Keystroke[] => [...text].map((key, index) => [Math.round(average * (0.6 + ((index * 37) % 60) / 75)), key]);
const total = (log: Keystroke[]) => log.reduce((sum, [delta]) => sum + delta, 0);
const start = async (userId: string, request: Parameters<typeof prepareRun>[2], now: Date): Promise<TypingRun> => ({
  ...(await prepareRun(db, userId, request, eco, now)),
  id: randomUUID(),
  startedAt: now.getTime(),
});
const DAY = new Date('2026-12-19T06:00:00Z');
const after = (run: TypingRun, log: Keystroke[]) => new Date(run.startedAt + Math.max(total(log), (run.seconds ?? 0) * 1000) + 100);

it('a timed run must last its whole time, pays XP for the first five runs and counts as the daily game once', async () => {
  const { id } = await user();
  const first = await start(id, { mode: 'PHRASES', key: 'friends' }, DAY);
  const log = human(first.text.slice(0, 60), 250);
  await expect(finishRun(db, first, log, eco, new Date(DAY.getTime() + 20_000))).rejects.toMatchObject({ code: 'TOO_EARLY' });
  expect(await finishRun(db, first, log, eco, after(first, log))).toMatchObject({
    counted: true,
    flagged: false,
    record: true,
    coins: eco.trio.perTask + eco.typing.coinPerRun,
    xp: 5,
  });
  await expect(finishRun(db, first, log, eco, after(first, log))).rejects.toMatchObject({ code: 'ALREADY_DONE' });
  const xp = [];
  for (let i = 0; i < 5; i += 1) {
    const now = new Date(Date.now());
    const run = await start(id, { mode: 'RACE' }, now);
    const keys = human(TEXT, 200);
    xp.push((await finishRun(db, run, keys, eco, after(run, keys))).xp);
  }
  expect(xp.filter((value) => value > 0).length).toBeLessThanOrEqual(eco.typing.paidRunsPerDay);
  expect(xp.at(-1)).toBe(0);
  expect((await getTypingTop(db, 'PHRASES', '2026-12-19')).filter((row) => row.userId === id)).toHaveLength(1);
});

it('robots and impossible clocks are stored but earn nothing', async () => {
  const { id } = await user();
  const robot = await start(id, { mode: 'RACE' }, DAY);
  const even = [...TEXT].map((key): Keystroke => [80, key]);
  expect(await finishRun(db, robot, even, eco, after(robot, even))).toMatchObject({ flagged: true, counted: false, xp: 0 });
  const liar = await start(id, { mode: 'RACE' }, DAY);
  expect((await finishRun(db, liar, human(TEXT, 200), eco, new Date(DAY.getTime() + 2_000))).flagged).toBe(true);
  expect(await getGhost(db, id)).toBeNull();
  await expect(start(id, { mode: 'RACE', key: 'ghost' }, DAY)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  const idle = await start(id, { mode: 'PHRASES', key: 'friends' }, DAY);
  expect(await finishRun(db, idle, human('Whe', 200), eco, after(idle, []))).toMatchObject({ counted: false, coins: 0 });
  expect((await getBalances(db, id)).XP).toBe(0);
});

it('the text of a dictation stays on the server until the run is over', async () => {
  const { id } = await user();
  const run = await start(id, { mode: 'DICTATION', key: 'A1' }, DAY);
  expect(run.text).toBe('');
  const log = human(TEXT, 200);
  expect(await finishRun(db, run, log, eco, after(run, log))).toMatchObject({ counted: true, accuracy: 100, text: TEXT });
});

it('routes open by record and the ghost repeats the best race', async () => {
  const { id } = await user();
  await expect(start(id, { mode: 'STORY', key: 'library' }, DAY)).rejects.toMatchObject({ code: 'LEVEL_TOO_LOW' });
  const run = await start(id, { mode: 'RACE' }, DAY);
  const log = human(TEXT, 200);
  expect((await finishRun(db, run, log, eco, after(run, log))).wpm).toBeGreaterThan(50);
  expect((await start(id, { mode: 'STORY', key: 'library' }, DAY)).text).toBe(TEXT);
  expect((await getGhost(db, id))!.timeline.at(-1)![1]).toBe(1);
});

it('the Grand Prix gives three attempts a day and pays season points once the day is over', async () => {
  const [fast, slow] = [await user(), await user()];
  const ride = async (userId: string, speed: number) => {
    const run = await start(userId, { mode: 'GRAND_PRIX' }, DAY);
    const log = human(TEXT, speed);
    return finishRun(db, run, log, eco, after(run, log));
  };
  await ride(fast.id, 150);
  await ride(slow.id, 300);
  await ride(slow.id, 280);
  await start(slow.id, { mode: 'GRAND_PRIX' }, DAY);
  await expect(start(slow.id, { mode: 'GRAND_PRIX' }, DAY)).rejects.toMatchObject({ code: 'ATTEMPT_LIMIT' });
  const stage = await getPrixStage(db, eco, DAY);
  expect(stage.number).toBe(51);
  expect(await getPrixTable(db, stage.seasonId)).toEqual([]);
  const tomorrow = new Date(DAY.getTime() + 86_400_000);
  await Promise.all([getPrixStage(db, eco, tomorrow), getPrixStage(db, eco, tomorrow)]);
  expect((await getPrixTable(db, stage.seasonId)).map((row) => [row.userId, row.points])).toEqual([
    [fast.id, 25],
    [slow.id, 18],
  ]);
});

it('word mode builds a text long enough for the time', async () => {
  const run = await start((await user()).id, { mode: 'WORDS', key: 'A1', seconds: 15 }, DAY);
  expect(run.text.split(' ')).toHaveLength(60);
  await expect(start((await user()).id, { mode: 'WORDS', key: 'A1', seconds: 17 }, DAY)).rejects.toMatchObject({ code: 'INVALID_STATE' });
});
