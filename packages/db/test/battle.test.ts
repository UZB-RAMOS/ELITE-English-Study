import { randomUUID } from 'node:crypto';
import { economyConfig as eco, PRACTICE_KINDS } from '@voyage/shared';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { seedContent } from '../prisma/content';
import { battleQuestions } from '../prisma/content/battle';
import { listening } from '../prisma/content/practice';
import { quizzes } from '../prisma/content/sections';
import { decks, parseWord } from '../prisma/content/words';
import {
  buyEmote,
  deckQuestions,
  exportContent,
  findBalanceMismatches,
  finishMatch,
  finishTable,
  getBalances,
  getBattleStats,
  getBattleTable,
  getEmoteSlots,
  importContent,
  pickBattleQuestions,
  postLedger,
  setEmoteSlots,
  startMatch,
} from '../src';
import { open } from './world';

const { db, user } = open(inject('contentUrl'));
beforeAll(() => seedContent(db));
afterAll(() => db.$disconnect());
const setup = { track: 'GRAMMAR', difficulty: 'EASY', seats: 2, bot: false } as const;
const score = (userId: string, correct: number, extra = {}) => ({ userId, correct, score: correct * 700, answered: 10, left: false, ...extra });

it('every sample question has four different options, every word fits its example', async () => {
  const all = Object.values(battleQuestions).flatMap((levels) => Object.values(levels).flat());
  expect(all).toHaveLength(90);
  expect(new Set(all.map((line) => line.split('|')[0])).size).toBe(90);
  expect(all.filter((line) => new Set(line.split('|').slice(1)).size !== 4)).toEqual([]);
  const words = decks.flatMap((deck) => deck.words.map(parseWord));
  expect(words).toHaveLength(60);
  expect(words.filter(({ lemma, example }) => !new RegExp(`\\b${lemma}\\b`, 'i').test(example))).toEqual([]);
  const picked = await pickBattleQuestions(db, 'KIDS', 'HARD', 10);
  expect(picked).toHaveLength(10);
  for (const { prompt, options, answer } of picked)
    expect(battleQuestions.KIDS.HARD.find((line) => line.startsWith(`${prompt}|`))!.split('|')[1]).toBe(options[answer]);
});

it('every section has sample tasks with clear questions, and the right options follow no common pattern', async () => {
  const lines = [...quizzes, ...listening].flatMap(({ slug, questions }) => questions.map((line) => ({ slug, parts: line.split('|') })));
  expect(lines.filter(({ parts }) => parts.length !== 5 || new Set(parts.slice(1)).size !== 4 || parts.some((part) => !part.trim()))).toEqual([]);
  const tasks = await db.practiceTask.findMany({ where: { lessonId: null } });
  expect(new Set(tasks.map((task) => task.slug)).size).toBe(quizzes.length + listening.length + 16);
  for (const kind of PRACTICE_KINDS) expect(tasks.filter((task) => task.kind === kind).length, kind).toBeGreaterThanOrEqual(5);
  const keys = tasks.map((task) => (task.questions as { answer: number }[]).slice(0, 4).map((row) => row.answer)).filter((key) => key.length === 4);
  const best = Math.max(
    ...Array.from({ length: 256 }, (_, n) => [0, 1, 2, 3].map((at) => (n >> (at * 2)) & 3)).map(
      (guess) => keys.filter((key) => key.filter((answer, at) => answer === guess[at]).length >= 3).length,
    ),
  );
  expect(best).toBeLessThan(keys.length / 4);
});

it('pays bolts, XP and a coin once, doubles the first win and gives nothing for a bot or leaving', async () => {
  const [a, b] = [await user(), await user()];
  const first = await startMatch(db, { ...setup, userIds: [a.id, b.id] });
  const results = await finishMatch(db, first, [score(a.id, 10), score(b.id, 4)], null, 10, eco);
  expect(results.map(({ id: _, ...row }) => row)).toEqual([
    { rank: 1, won: true, flawless: true, firstWin: true, bolts: 40, xp: 10, coins: 2 },
    { rank: 2, won: false, flawless: false, firstWin: false, bolts: 3, xp: 4, coins: 2 },
  ]);
  await expect(finishMatch(db, first, [score(a.id, 10), score(b.id, 4)], null, 10, eco)).rejects.toMatchObject({ code: 'ALREADY_DONE' });
  const second = await startMatch(db, { ...setup, userIds: [a.id, b.id] });
  const again = await finishMatch(db, second, [score(a.id, 3), score(b.id, 0, { left: true, score: 5000 })], null, 10, eco);
  expect(again.map((row) => [row.bolts, row.coins])).toEqual([
    [15, 1],
    [0, 0],
  ]);
  const practice = await startMatch(db, { ...setup, bot: true, userIds: [a.id] });
  expect((await finishMatch(db, practice, [score(a.id, 10)], 100, 10, eco))[0]).toMatchObject({ won: true, bolts: 0, xp: 0, coins: 0 });
  expect(await getBalances(db, a.id)).toMatchObject({ BATTLE_BOLT: 55, XP: 13, COIN: eco.trio.perTask + 2 * eco.battle.coinPerMatch });
  expect(await getBattleStats(db, a.id)).toMatchObject({ wins: 2, games: 2, streak: 2, wonToday: true });
  expect((await getBattleTable(db, null)).find((row) => row.userId === b.id)).toMatchObject({ wins: 0, games: 2, bolts: 3 });
  expect(await findBalanceMismatches(db)).toEqual([]);
});

it('stops paying at the daily limit', async () => {
  const [a, b] = [await user(), await user()];
  const small = { ...eco, battle: { ...eco.battle, dailyBolts: 20 } };
  const bolts: number[] = [];
  for (let i = 0; i < 2; i += 1)
    bolts.push((await finishMatch(db, await startMatch(db, { ...setup, userIds: [a.id, b.id] }), [score(a.id, 2), score(b.id, 1)], null, 10, small))[0]!.bolts);
  expect(bolts).toEqual([20, 0]);
});
it('pays a coin for the first matches of a day only, so two friends cannot farm', async () => {
  const [a, b] = [await user(), await user()];
  const few = { ...eco, battle: { ...eco.battle, paidMatchesPerDay: 2 } };
  for (let i = 0; i < 4; i += 1)
    await finishMatch(db, await startMatch(db, { ...setup, userIds: [a.id, b.id] }), [score(a.id, 2), score(b.id, 1)], null, 10, few);
  expect((await getBalances(db, a.id)).COIN).toBe(eco.trio.perTask + 2 * eco.battle.coinPerMatch);
});

it('an emotion is bought once with the right currency; slots accept only owned ones', async () => {
  const a = await user();
  expect(await getEmoteSlots(db, a.id)).toEqual(['bravo', 'laugh', 'smile', 'thinking']);
  await expect(buyEmote(db, a.id, 'great')).rejects.toMatchObject({ code: 'INSUFFICIENT_BALANCE' });
  await db.$transaction((tx) => postLedger(tx, { userId: a.id, currency: 'BATTLE_BOLT', amount: 60, reason: 'BATTLE', key: randomUUID() }));
  const tries = await Promise.allSettled([buyEmote(db, a.id, 'great'), buyEmote(db, a.id, 'great')]);
  expect(tries.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
  expect((await getBalances(db, a.id)).BATTLE_BOLT).toBe(10);
  await expect(setEmoteSlots(db, a.id, ['party', null, null, null])).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await setEmoteSlots(db, a.id, ['great', null, 'smile', null]);
  expect(await getEmoteSlots(db, a.id)).toEqual(['great', null, 'smile', null]);
});

it('a live quiz is built from a deck and pays every player', async () => {
  const deck = await db.deck.findUniqueOrThrow({ where: { slug: 'everyday-a1' } });
  const questions = await deckQuestions(db, deck.id, 5);
  expect(questions).toHaveLength(5);
  for (const { prompt, options, answer } of questions) {
    expect(prompt).toContain('____');
    expect(new Set(options).size).toBe(4);
    expect(prompt.toLowerCase()).not.toContain(options[answer]!.toLowerCase());
  }
  const [a, b] = [await user(), await user()];
  await finishTable(db, 'live-quiz', [a.id, b.id], [a.id], eco);
  expect(await getBalances(db, b.id)).toMatchObject({ XP: 8, COIN: eco.trio.perTask + eco.games.coinPerGame });
});

it('content moves between schools as one file: a dry run writes nothing, a second import changes nothing', async () => {
  const admin = await user('SUPER_ADMIN');
  const teacher = await user('TEACHER');
  const file = JSON.parse(JSON.stringify(await exportContent(db)));
  expect(file.courses).toHaveLength(3);
  await expect(importContent(db, teacher, file, true)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  expect(await importContent(db, admin, file, false)).toMatchObject({ courses: 0, lessons: 0, words: 0 });
  file.courses = [{ ...file.courses.find((course: { slug: string }) => course.slug === 'first-english'), slug: 'copied-course' }];
  const questions = JSON.stringify(file.courses).split('"prompt"').length - 1;
  file.decks = [{ ...file.decks[0], slug: 'copied-deck' }];
  expect(await importContent(db, admin, file, true)).toMatchObject({ courses: 1, lessons: 6, words: 20 });
  expect(await db.course.count({ where: { slug: 'copied-course' } })).toBe(0);
  await importContent(db, admin, file, false);
  expect(await db.lesson.count({ where: { module: { course: { slug: 'copied-course' } } } })).toBe(6);
  expect(await db.question.count({ where: { quiz: { lesson: { module: { course: { slug: 'copied-course' } } } } } })).toBe(questions);
  await expect(importContent(db, admin, { version: 1, courses: [{ slug: 'x' }] }, true)).rejects.toThrow();
});
