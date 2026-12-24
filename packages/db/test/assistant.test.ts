import { economyConfig as eco } from '@voyage/shared';
import { afterAll, expect, inject, it } from 'vitest';
import { askAssistant, clearAssistant, dropQuestion, getAssistant, getTutorUsage, hideQuestion, saveAnswer } from '../src';
import { open } from './world';

const { db, user } = open(inject('databaseUrl'));
afterAll(() => db.$disconnect());
const config = { ...eco, tutor: { freePerDay: 2, premiumPerDay: 3 } };
const DAY = 86_400_000;

it('questions are limited by plan, and clearing the history does not reset the limit', async () => {
  const student = await user();
  const first = await askAssistant(db, student.id, 'When do we use “since”?', config);
  expect(first.messages).toMatchObject([{ fromUser: true, body: 'When do we use “since”?' }]);
  await saveAnswer(db, student.id, 'We use it with a starting point.', true);
  const second = await askAssistant(db, student.id, 'Give an example', config);
  expect(second.messages).toHaveLength(3);
  expect(second.messages[1]).toMatchObject({ fromUser: false, demo: true });
  await expect(askAssistant(db, student.id, 'One more', config)).rejects.toMatchObject({ code: 'DAILY_LIMIT' });
  await clearAssistant(db, student.id);
  expect(await getAssistant(db, student.id, config)).toEqual({ messages: [], used: 2, limit: 2 });
  await expect(askAssistant(db, student.id, 'One more', config)).rejects.toMatchObject({ code: 'DAILY_LIMIT' });
  await db.subscription.create({ data: { userId: student.id, activeUntil: new Date(Date.now() + DAY) } });
  expect((await askAssistant(db, student.id, 'And now?', config)).messages).toHaveLength(1);
  expect((await getAssistant(db, student.id, config, new Date(Date.now() + DAY))).used).toBe(0);
  expect(await getTutorUsage(db, [student.id], new Date(0))).toEqual(new Map([[student.id, 3]]));
});

it('two questions at once cannot pass the limit', async () => {
  const student = await user();
  const results = await Promise.allSettled(['a1', 'b2', 'c3', 'd4'].map((text) => askAssistant(db, student.id, text, config)));
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
});

it('personal data is refused; a failed question is free, a refused one is hidden but counted', async () => {
  const student = await user();
  await expect(askAssistant(db, student.id, 'Raqamim +998 90 123 45 67', config)).rejects.toMatchObject({ code: 'TEXT_REJECTED' });
  await expect(askAssistant(db, student.id, 'pochtam ali@example.com', config)).rejects.toMatchObject({ code: 'TEXT_REJECTED' });
  await dropQuestion(db, (await askAssistant(db, student.id, 'Savol', config)).questionId);
  expect((await getAssistant(db, student.id, config)).used).toBe(0);
  await hideQuestion(db, (await askAssistant(db, student.id, 'Bad question', config)).questionId);
  expect(await getAssistant(db, student.id, config)).toMatchObject({ messages: [], used: 1 });
});
