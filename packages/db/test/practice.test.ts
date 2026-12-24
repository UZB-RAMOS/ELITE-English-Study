import { randomUUID } from 'node:crypto';
import { economyConfig as eco, type CardAnswer } from '@voyage/shared';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  actGame,
  answerCard,
  answerPlacement,
  canReadFile,
  expiredRecordings,
  forgetRecording,
  getBalances,
  getPractice,
  getReview,
  getWordStats,
  openPlacement,
  overrideLevel,
  reviewRecording,
  reviewWriting,
  saveRecording,
  saveWriting,
  startGame,
  submitListening,
  type Staff,
} from '../src';
import { open, word } from './world';

const { db, user, titles, school } = open(inject('databaseUrl'));
afterAll(() => db.$disconnect());
const LEMMAS = ['apple', 'bread', 'chair', 'table', 'horse', 'river', 'music', 'plane'];
let w: Awaited<ReturnType<typeof school>>;
const slugs = { listen: randomUUID(), speak: randomUUID(), write: randomUUID() };
beforeAll(async () => {
  w = await school();
  await db.deck.create({ data: { slug: randomUUID(), ...titles('D'), level: 'A1', track: 'GENERAL', words: { create: LEMMAS.map(word) } } });
  const base = { level: 'A1' as const, ...titles('Task') };
  await db.practiceTask.createMany({
    data: [
      { ...base, slug: slugs.listen, kind: 'LISTENING', questions: [0, 1, 1].map((answer) => ({ prompt: '?', options: ['a', 'b'], answer })) },
      { ...base, slug: slugs.speak, kind: 'SPEAKING' },
      { ...base, slug: slugs.write, kind: 'WRITING', minWords: 3, maxWords: 6 },
    ],
  });
  const levels = ['PRE_A1', 'A1', 'A2', 'B1', 'B2', 'C1'] as const;
  await db.placementQuestion.createMany({
    data: levels.flatMap((level) =>
      Array.from({ length: 12 }, (_, i) => ({
        level,
        skill: (['GRAMMAR', 'VOCABULARY', 'READING'] as const)[i % 3]!,
        prompt: `${level} ${i}`,
        options: ['a', 'b'],
        answer: 0,
      })),
    ),
  });
});

describe('flashcards', () => {
  const day = (n: number) => new Date(Date.parse('2026-12-01T06:00:00Z') + n * 86_400_000);
  const small = { ...eco, srs: { ...eco.srs, dailyCap: 3 } };
  const learn = async (userId: string, n: number, answer: CardAnswer) => {
    const { cards } = await getReview(db, userId, small, day(n));
    let last = { left: 0, finished: false, coins: 0, xp: 0 };
    for (const card of cards) last = await answerCard(db, userId, card.id, answer, small, day(n));
    return { cards: cards.length, ...last };
  };
  it('keeps the daily cap, pays once per finished session and learns a word after three days in a row', async () => {
    const { id } = (await school()).student;
    expect(await learn(id, 0, 'KNOW')).toEqual({ cards: 3, left: 0, finished: true, coins: 3, xp: 20 });
    expect(await learn(id, 0, 'KNOW')).toMatchObject({ cards: 3, coins: 0, xp: 0 });
    expect(await getBalances(db, id)).toMatchObject({ COIN: 3, XP: 20 });
    // Day 1 brings the first three words back; they fill the cap before any new word.
    await learn(id, 1, 'KNOW');
    expect((await getWordStats(db, id, small, day(1))).learned).toBe(0);
    await learn(id, 3, 'KNOW');
    expect((await getWordStats(db, id, small, day(3))).learned).toBe(3);
    const review = await db.wordReview.findFirstOrThrow({ where: { userId: id, learnedAt: { not: null } } });
    expect(review).toMatchObject({ streak: 3, box: 3 });
  });
  it('refuses a card that is not part of the session', async () => {
    const { id } = (await school()).student;
    await getReview(db, id, small, day(0));
    await expect(answerCard(db, id, 'nope', 'KNOW', small, day(0))).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('practice tasks', () => {
  const stranger = async (): Promise<Staff> => ({ id: (await user('TEACHER')).id, role: 'TEACHER', branchId: w.home.id });
  it('checks listening on the server, hides the answers and pays XP once', async () => {
    const task = await getPractice(db, w.student.id, 'LISTENING', slugs.listen, eco);
    expect(JSON.stringify(task.questions)).not.toContain('answer');
    expect(await submitListening(db, w.student.id, slugs.listen, [1, 0, 0], eco)).toMatchObject({ percent: 0, passed: false, xp: 0 });
    expect(await submitListening(db, w.student.id, slugs.listen, [0, 1, 0], eco)).toMatchObject({ percent: 67, passed: true, xp: 15 });
    expect(await submitListening(db, w.student.id, slugs.listen, [0, 1, 1], eco)).toMatchObject({ percent: 100, xp: 0 });
  });
  it('needs consent for a voice, prefers the grade of the teacher and forgets the file after the retention time', async () => {
    const input = { slug: slugs.speak, fileKey: 'voice/1', mime: 'audio/webm', seconds: 20, consent: true, score: { value: 55, demo: true } };
    await expect(saveRecording(db, w.student.id, { ...input, consent: false }, eco)).rejects.toMatchObject({ code: 'CONSENT_NEEDED' });
    await expect(saveRecording(db, w.student.id, { ...input, seconds: 121 }, eco)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const { id } = await saveRecording(db, w.student.id, input, eco);
    const review = { score: 80, comment: 'Clear', rubric: {}, replyKey: 'voice/reply' };
    await expect(reviewRecording(db, await stranger(), id, review)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await reviewRecording(db, w.staff, id, review);
    expect((await getPractice(db, w.student.id, 'SPEAKING', slugs.speak, eco)).recordings[0]).toMatchObject({ autoScore: 55, demo: true, teacherScore: 80 });

    const mate = await user('STUDENT', w.home.id);
    const boss: Staff = { id: (await user('BRANCH_ADMIN')).id, role: 'BRANCH_ADMIN', branchId: w.home.id };
    const can = (viewer: Staff) => canReadFile(db, viewer, 'voice/1');
    expect(await can({ id: w.student.id, role: 'STUDENT', branchId: w.home.id })).toBe(true);
    expect(await can(w.staff)).toBe(true);
    expect(await can(boss)).toBe(true);
    expect(await can({ ...boss, branchId: 'other' })).toBe(false);
    expect(await can({ id: mate.id, role: 'STUDENT', branchId: w.home.id })).toBe(false);
    expect(await can(await stranger())).toBe(false);
    expect(await canReadFile(db, w.staff, 'unknown')).toBe(false);

    const later = new Date(Date.now() + 91 * 86_400_000);
    expect((await expiredRecordings(db, later)).map((row) => row.id)).toContain(id);
    await forgetRecording(db, id);
    expect(await expiredRecordings(db, later)).toEqual([]);
  });
  it('counts the words of a text and lets only the own teacher mark it', async () => {
    const write = (text: string) => saveWriting(db, w.student.id, slugs.write, text, eco);
    await expect(write('too short')).rejects.toMatchObject({ code: 'WORD_LIMIT' });
    const { id } = await write('I like this old city');
    const review = { state: 'GRADED' as const, grade: 70, comment: '', rubric: {}, remarks: [{ from: 0, to: 1, note: 'ok' }], replyKey: null };
    await expect(reviewWriting(db, await stranger(), id, review)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await expect(reviewWriting(db, w.staff, id, { ...review, remarks: [{ from: 5, to: 99, note: 'x' }] })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await reviewWriting(db, w.staff, id, review);
    await expect(write('I like this new city')).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});

describe('placement test', () => {
  const run = async (right: (level: string) => boolean) => {
    const { id } = await user();
    let view = await openPlacement(db, id, eco);
    const first = view.question!.id;
    for (let guard = 0; view.question && guard < 60; guard += 1)
      view = await answerPlacement(db, id, view.question.id, right(view.question.prompt) ? 0 : 1, eco);
    return { id, view, first };
  };
  it('asks 25 questions, follows the level of the student and opens the right step', async () => {
    const { id, view } = await run((prompt) => /^(PRE_A1|A1|A2|B1) /.test(prompt));
    expect(view).toMatchObject({ number: 25, total: 25, question: null, result: 'B1' });
    expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ cefr: 'B1', placement: 'DONE', level: 3 });
    await expect(openPlacement(db, id, eco)).rejects.toMatchObject({ code: 'ALREADY_DONE' });
  });
  it('gives the lowest level to wrong answers and ignores a repeated answer', async () => {
    expect((await run(() => false)).view.result).toBe('PRE_A1');
    const { id } = await user();
    const start = await openPlacement(db, id, eco);
    await answerPlacement(db, id, start.question!.id, 0, eco);
    expect((await answerPlacement(db, id, start.question!.id, 0, eco)).number).toBe(2);
  });
  it('lets only the own teacher change the level', async () => {
    const stranger: Staff = { id: (await user('TEACHER')).id, role: 'TEACHER', branchId: w.home.id };
    await expect(overrideLevel(db, stranger, w.student.id, { cefr: 'B1' })).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await overrideLevel(db, w.staff, w.student.id, { cefr: 'A2' });
    expect(await db.user.findUniqueOrThrow({ where: { id: w.student.id } })).toMatchObject({ cefr: 'A2', placement: 'DONE' });
    expect(await db.auditLog.count({ where: { targetId: w.student.id, action: 'PLACEMENT' } })).toBe(1);
  });
});

it('a word game keeps its answer on the server, pays a won game and closes during class', async () => {
  const { student, group, lessons } = await school();
  const game = await startGame(db, student.id, 'word-guess', 'uz');
  const row = await db.gameSession.findUniqueOrThrow({ where: { id: game.id } });
  const lemma = (row.state as unknown as { words: { lemma: string }[] }).words[0]!.lemma;
  expect(JSON.stringify(game.view.answers ?? null)).not.toContain(lemma);
  await expect(actGame(db, w.student.id, game.id, lemma, eco)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  expect(await actGame(db, student.id, game.id, lemma, eco)).toMatchObject({ view: { done: true }, xp: 8, coins: 1 });
  await expect(actGame(db, student.id, game.id, lemma, eco)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  const now = Date.now();
  await db.lessonSession.create({ data: { groupId: group.id, lessonId: lessons[0]!.id, startsAt: new Date(now - 1e6), endsAt: new Date(now + 1e6) } });
  await expect(startGame(db, student.id, 'hangman', 'uz')).rejects.toMatchObject({ code: 'CLASS_TIME' });
});
