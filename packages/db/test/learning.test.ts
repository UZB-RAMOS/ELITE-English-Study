import { randomUUID } from 'node:crypto';
import { economyConfig as eco } from '@voyage/shared';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  checkIn,
  findBalanceMismatches,
  finishReadingLesson,
  getBalances,
  getCourseProgress,
  getLevelStatus,
  getMyWork,
  giftCoins,
  markAttendance,
  reviewHomework,
  skipLevel,
  submitHomework,
  submitQuiz,
  submitSurvey,
  viewElement,
  type Staff,
} from '../src';
import { open } from './world';

const { db, user, school } = open(inject('databaseUrl'));
afterAll(async () => {
  expect(await findBalanceMismatches(db)).toEqual([]);
  await db.$disconnect();
});
let w: Awaited<ReturnType<typeof school>>;
beforeEach(async () => {
  w = await school();
});
const NOW = Date.parse('2026-12-18T05:00:00Z');
const at = (minutes: number) => new Date(NOW + minutes * 60_000);
const coin = async () => (await getBalances(db, w.student.id)).COIN;
const read = async (lesson: number, count = 9) => {
  for (const { id } of w.lessons[lesson]!.elements.slice(0, count)) await viewElement(db, w.student.id, id, eco);
};
const quiz = (lesson: number, right: number, minute = 0) => {
  const answers = Object.fromEntries(w.lessons[lesson]!.quiz!.questions.map((q, i) => [q.id, [i < right ? '1' : '0']]));
  return submitQuiz(db, w.student.id, w.lessons[lesson]!.id, answers, eco, at(minute));
};

describe('lessons', () => {
  it('opens the quiz after half of the study steps', async () => {
    await expect(quiz(0, 5)).rejects.toMatchObject({ code: 'QUIZ_LOCKED' });
    await read(0, 1);
    expect(await quiz(0, 5)).toMatchObject({ percent: 100, passed: true, coins: 15, xp: 40 });
  });
  it('locks the next quiz below 60 percent, pays only the improvement and gives the module gift once', async () => {
    await read(0);
    expect(await quiz(0, 2)).toMatchObject({ correct: 2, total: 5, percent: 40, passed: false, coins: 6, xp: 16 });
    await expect(quiz(2, 1, 10)).rejects.toMatchObject({ code: 'LESSON_LOCKED' });
    const passed = await quiz(0, 3, 10);
    expect(passed).toMatchObject({ percent: 60, passed: true, coins: 3, xp: 8 });
    expect(passed.review[0]!.answers).toEqual(['1']);
    expect(await quiz(0, 1, 20)).toMatchObject({ percent: 20, coins: 0, xp: 0 });
    await read(1);
    expect(await finishReadingLesson(db, w.student.id, w.lessons[1]!.id, eco, at(21))).toMatchObject({ coins: 15, xp: 40 });
    expect(await quiz(2, 1, 22)).toMatchObject({ percent: 100, coins: 25 });
    expect(await getCourseProgress(db, w.student.id, w.course.id, eco)).toMatchObject({ done: 3, total: 3, percent: 100, currentId: null });
  });
  it('hides the right answers until the quiz is passed and makes the student wait before a retry', async () => {
    await read(0);
    expect((await quiz(0, 1)).review.every((row) => row.answers.length === 0)).toBe(true);
    await expect(quiz(0, 5, 4)).rejects.toMatchObject({ code: 'RETRY_LATER' });
    expect(await quiz(0, 5, 5)).toMatchObject({ passed: true });
  });
  it('respects the attempt limit and hides courses the student is not in', async () => {
    await read(0);
    await quiz(0, 5);
    await quiz(2, 0, 10);
    await quiz(2, 0, 20);
    await expect(quiz(2, 1, 30)).rejects.toMatchObject({ code: 'ATTEMPT_LIMIT' });
    const stranger = await user();
    await expect(submitQuiz(db, stranger.id, w.lessons[0]!.id, {}, eco)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(viewElement(db, stranger.id, w.lessons[0]!.elements[0]!.id, eco)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
  it('a reading lesson needs every step', async () => {
    await read(0);
    await quiz(0, 5);
    await expect(finishReadingLesson(db, w.student.id, w.lessons[1]!.id, eco)).rejects.toMatchObject({ code: 'TOO_EARLY' });
    await expect(finishReadingLesson(db, w.student.id, w.lessons[0]!.id, eco)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
  it('pays lesson coins only up to the daily limit of that source', async () => {
    const low = { ...eco, dailyCaps: { ...eco.dailyCaps, lesson: 10 } };
    await read(0);
    const answers = Object.fromEntries(w.lessons[0]!.quiz!.questions.map((q) => [q.id, ['1']]));
    expect(await submitQuiz(db, w.student.id, w.lessons[0]!.id, answers, low)).toMatchObject({ coins: 10, xp: 40 });
  });
});

describe('levels', () => {
  it('opens the next step by XP, or for coins with a ledger entry', async () => {
    await read(0);
    await quiz(0, 5);
    expect(await getLevelStatus(db, w.student.id, eco)).toMatchObject({ level: 1, missing: 60, target: 100 });
    await expect(skipLevel(db, w.student.id, 3, eco)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const both = await Promise.allSettled([skipLevel(db, w.student.id, 2, eco), skipLevel(db, w.student.id, 2, eco)]);
    expect(both).toEqual([2, 2].map((level) => ({ status: 'fulfilled', value: { level } }))); // A double click is charged once.
    expect(await coin()).toBe(15 - eco.levels.skipPrice);
    expect(await db.ledgerEntry.count({ where: { userId: w.student.id, reason: 'LEVEL_SKIP' } })).toBe(1);
    await expect(skipLevel(db, w.student.id, 3, eco)).rejects.toMatchObject({ code: 'INSUFFICIENT_BALANCE' });
  });
});

describe('class time', () => {
  const session = () =>
    db.lessonSession.create({
      data: { groupId: w.group.id, lessonId: w.lessons[0]!.id, startsAt: new Date('2026-12-18T11:20:00Z'), endsAt: new Date('2026-12-18T12:50:00Z') },
    });
  it('gives one coin for a check-in and two after the teacher confirms', async () => {
    const { id } = await session();
    const enter = (time: string) => checkIn(db, w.student.id, id, eco, new Date(`2026-12-18T${time}:00Z`));
    await expect(enter('11:04')).rejects.toMatchObject({ code: 'TOO_EARLY' });
    await expect(enter('12:51')).rejects.toMatchObject({ code: 'TOO_LATE' });
    expect(await enter('11:05')).toEqual({ coins: 1 });
    await expect(enter('11:06')).rejects.toMatchObject({ code: 'ALREADY_DONE' });
    const mark = (state: 'PRESENT' | 'ABSENT', staff: Staff = w.staff, value?: number) =>
      markAttendance(db, staff, { sessionId: id, userId: w.student.id, state, coin: value }, eco);
    await Promise.all([mark('PRESENT'), mark('PRESENT')]);
    expect(await coin()).toBe(2);
    await mark('PRESENT', w.staff, 99);
    expect(await coin()).toBe(2);
    await mark('ABSENT');
    expect(await coin()).toBe(0);
    const other: Staff = { id: (await user('TEACHER')).id, role: 'TEACHER', branchId: w.home.id };
    await expect(mark('PRESENT', other)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await expect(mark('PRESENT', { ...w.staff, id: w.student.id, role: 'STUDENT' })).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  });
  it('accepts one survey per finished lesson', async () => {
    const { id } = await session();
    const send = (now: string) =>
      submitSurvey(db, w.student.id, { sessionId: id, stars: 5, understood: true, interesting: true, comment: '' }, eco, new Date(now));
    await expect(send('2026-12-18T12:00:00Z')).rejects.toMatchObject({ code: 'TOO_EARLY' });
    expect(await send('2026-12-19T00:00:00Z')).toEqual({ coins: 1 });
    await expect(send('2026-12-19T00:00:00Z')).rejects.toMatchObject({ code: 'ALREADY_DONE' });
  });
});

it('bonus coins need a reason, the right teacher and stay under the daily limit', async () => {
  const gift = { userId: w.student.id, amount: 60, note: 'Great answer', requestKey: randomUUID() };
  const stranger: Staff = { id: (await user('TEACHER')).id, role: 'TEACHER', branchId: null };
  await expect(giftCoins(db, stranger, gift, eco)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await expect(giftCoins(db, w.staff, { ...gift, note: ' ' }, eco)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await giftCoins(db, w.staff, gift, eco);
  await giftCoins(db, w.staff, gift, eco);
  expect(await coin()).toBe(60);
  await expect(giftCoins(db, w.staff, { ...gift, requestKey: randomUUID() }, eco)).rejects.toMatchObject({ code: 'DAILY_LIMIT' });
});

describe('homework', () => {
  const send = (extra: object = {}) =>
    submitHomework(db, w.student.id, { assignmentId: w.lessons[1]!.assignments[0]!.id, text: 'My work', link: null, file: null, ...extra }, eco);
  beforeEach(async () => {
    await read(0);
    await quiz(0, 5);
  });
  it('can be sent again until it is graded and returns the replaced file', async () => {
    await send({ file: { key: 'a', name: 'a.pdf' } });
    const again = await send({ file: { key: 'b', name: 'b.pdf' } });
    expect(again.replaced).toBe('a');
    await expect(send({ text: 'x'.repeat(257) })).rejects.toMatchObject({ code: 'WORD_LIMIT' });
    const review = { state: 'GRADED' as const, grade: 90, comment: 'Good', rubric: { grammar: 4 }, audioKey: null };
    const stranger: Staff = { id: (await user('TEACHER')).id, role: 'TEACHER', branchId: w.home.id };
    await expect(reviewHomework(db, stranger, again.id, review)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await reviewHomework(db, w.staff, again.id, review);
    await expect(reviewHomework(db, w.staff, again.id, review)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(send()).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(await getMyWork(db, w.student.id)).toMatchObject([{ kind: 'UPLOAD', state: 'GRADED', grade: 90, fileKey: 'b' }]);
  });
  it('shows a missed deadline', async () => {
    await db.assignment.update({ where: { id: w.lessons[1]!.assignments[0]!.id }, data: { dueAt: new Date(0) } });
    expect(await getMyWork(db, w.student.id)).toMatchObject([{ state: 'LATE', late: true }]);
  });
});
