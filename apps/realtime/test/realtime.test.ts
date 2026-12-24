import { createDb, getBalances, type PlayedQuestion } from '@voyage/db';
import { CLOSED_ELSEWHERE, CLOSED_FLOOD, type BattleView } from '@voyage/shared';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import type {} from '../../../packages/db/test/setup';
import { seedContent } from '../../../packages/db/prisma/content';
import { battleQuestions } from '../../../packages/db/prisma/content/battle';
import { createRealtime } from '../src/server';
import { Client, createStudent, ORIGIN, SECRET } from './client';

const db = createDb(inject('contentUrl'));
let port = 0;
let service: Awaited<ReturnType<typeof createRealtime>>;
const timing = { countdown: 30, question: 900, reveal: 20, grace: 700, raceQueue: 300, raceGather: 50, botMin: 20, botMax: 60 };
beforeAll(async () => {
  await seedContent(db);
  await db.typingText.updateMany({ where: { mode: 'RACE' }, data: { body: 'the train is ready, students are waiting and the signal has come' } });
  service = await createRealtime({ db, secret: SECRET, origins: [ORIGIN], timing });
  port = await service.listen(0);
});
afterAll(async () => {
  await service.close();
  await db.$disconnect();
});

const subject = { track: 'GRAMMAR', difficulty: 'EASY' } as const;
const bank = Object.values(battleQuestions)
  .flatMap((levels) => Object.values(levels).flat())
  .map((line) => line.split('|'));
const rightOption = (question: Pick<PlayedQuestion, 'prompt' | 'options'>) =>
  question.options.indexOf(bank.find(([prompt]) => prompt === question.prompt)![1]!);
/** Plays every question until the match is over. */
const play = async (client: Client, right: (index: number) => boolean) => {
  let done = -1;
  while (client.room?.phase !== 'DONE') {
    await client.until(() => client.room?.phase === 'DONE' || (client.room?.phase === 'QUESTION' && client.room.question!.index > done), 'next question');
    const question = (client.room as BattleView).question;
    if (client.room!.phase !== 'QUESTION' || !question) continue;
    done = question.index;
    expect(question.answer).toBeNull();
    const good = rightOption(question);
    client.say({ t: 'battle.answer', index: question.index, option: right(question.index) ? good : (good + 1) % question.options.length });
  }
  await client.until(() => client.room?.results != null, 'results');
};
const pair = async () => {
  const people = [await createStudent(db), await createStudent(db)] as const;
  const clients = [await Client.connect(port, people[0].token), await Client.connect(port, people[1].token)] as const;
  return { people, clients };
};

it('refuses strangers, other sites, wrong messages and floods', async () => {
  const student = await createStudent(db);
  await expect(Client.connect(port, 'wrong')).rejects.toThrow('UNAUTHORIZED');
  await expect(Client.connect(port, student.token, 'https://evil.example')).rejects.toThrow('websocket error');
  const client = await Client.connect(port, student.token);
  client.raw({ t: 'battle.score', score: 9999 });
  await client.until(() => client.last('error')?.code === 'INVALID', 'refusal');
  for (let i = 0; i < 60; i += 1) client.raw('nonsense');
  await client.until(() => client.closed && client.last('closed')?.reason === CLOSED_FLOOD, 'flood');
});

it('two students meet in the queue and play a complete battle scored by the server', async () => {
  const {
    people,
    clients: [a, b],
  } = await pair();
  a.say({ t: 'battle.queue', ...subject, branchOnly: false });
  await a.until(() => a.last('battle.queue')?.leftMs === 30_000, 'queue');
  b.say({ t: 'battle.queue', ...subject, branchOnly: false });
  await Promise.all([play(a, () => true), play(b, (index) => index < 3)]);
  const results = a.room!.results!;
  expect(results.find((row) => row.id === people[0].id)).toMatchObject({ rank: 1, won: true, flawless: true, firstWin: true, bolts: 40, xp: 10 });
  expect(results.find((row) => row.id === people[1].id)).toMatchObject({ rank: 2, won: false, bolts: 3 });
  expect((await getBalances(db, people[0].id)).BATTLE_BOLT).toBe(40);
  a.say({ t: 'battle.rematch' });
  b.say({ t: 'battle.rematch' });
  await a.phase('QUESTION');
  a.drop();
  b.drop();
});

it('a reconnecting student returns to the same question; the old tab is closed', async () => {
  const {
    people,
    clients: [a, b],
  } = await pair();
  a.say({ t: 'battle.room', ...subject, seats: 2, scope: 'ALL' });
  await a.phase('LOBBY');
  b.say({ t: 'battle.join', code: a.room!.code });
  await b.phase('QUESTION');
  b.drop();
  await a.until(() => a.room?.players.find((row) => row.id === people[1].id)?.online === false, 'offline mark');
  const back = await Client.connect(port, people[1].token);
  await back.until(() => back.room?.code === a.room!.code, 'same room');
  const second = await Client.connect(port, people[1].token);
  await back.until(() => back.closed && back.last('closed')?.reason === CLOSED_ELSEWHERE, 'old tab closed');
  await second.until(() => second.room?.code === a.room!.code, 'game moved');
  expect(a.room!.players.every((row) => !row.left)).toBe(true);
  a.drop();
  second.drop();
});

it('a student who does not come back loses, and the other wins only with a right answer', async () => {
  const {
    people,
    clients: [a, b],
  } = await pair();
  a.say({ t: 'battle.room', ...subject, seats: 2, scope: 'ALL' });
  await a.phase('LOBBY');
  b.say({ t: 'battle.join', code: a.room!.code });
  await b.phase('QUESTION');
  b.drop();
  await play(a, () => true);
  expect(a.room!.results!.find((row) => row.id === people[0].id)).toMatchObject({ won: true });
  expect(a.room!.results!.find((row) => row.id === people[1].id)).toMatchObject({ won: false, bolts: 0 });
  a.drop();
});

it('practice with the bot pays nothing, and rooms respect their limits', async () => {
  const {
    people,
    clients: [a, b],
  } = await pair();
  a.say({ t: 'battle.bot', ...subject });
  await play(a, () => true);
  expect(a.room!.results).toMatchObject([{ id: people[0].id, bolts: 0 }]);
  a.say({ t: 'battle.room', ...subject, seats: 4, scope: 'GROUP' });
  await a.phase('LOBBY');
  b.say({ t: 'battle.join', code: a.room!.code });
  await b.until(() => b.last('error')?.code === 'NOT_ALLOWED', 'scope');
  b.say({ t: 'battle.looking', on: true, ...subject });
  await a.until(() => a.last('lobby')?.looking.some((row) => row.id === people[1].id) === true, 'looking list');
  a.say({ t: 'battle.leave' });
  a.say({ t: 'battle.invite', userId: people[1].id, ...subject });
  await b.until(() => b.last('battle.invited') !== undefined, 'invitation');
  expect(await db.notification.count({ where: { userId: people[1].id, type: 'BATTLE' } })).toBe(1);
  b.say({ t: 'battle.decline', code: b.last('battle.invited')!.code });
  await a.until(() => a.last('battle.declined') !== undefined, 'decline');
  a.drop();
  b.drop();
});

it('a live race is replayed by the server; nobody to race means a clear answer', async () => {
  const alone = await Client.connect(port, (await createStudent(db)).token);
  alone.say({ t: 'race.queue' });
  await alone.until(() => alone.last('race.timeout') !== undefined, 'race timeout');
  const {
    clients: [a, b],
  } = await pair();
  a.say({ t: 'race.queue' });
  b.say({ t: 'race.queue' });
  await a.until(() => a.last('race')?.race?.phase === 'RUNNING', 'race start');
  const text = a.last('race')!.race!.text!;
  let at = 0;
  for (const [index, key] of [...text].entries()) {
    const pause = 60 + ((index * 37) % 50);
    at += pause;
    await new Promise((resolve) => setTimeout(resolve, pause));
    a.say({ t: 'race.keys', keys: [[pause, key]] });
  }
  expect(at).toBeGreaterThan(0);
  await a.until(() => (a.last('race')?.race?.racers.find((row) => row.place === 1)?.wpm ?? 0) > 0, 'place');
  await b.until(() => b.last('race')!.race!.racers.some((row) => row.share === 1), 'rival progress');
  b.say({ t: 'race.leave' });
  await a.until(() => a.last('race')?.race?.phase === 'DONE', 'race end');
  alone.drop();
  a.drop();
  b.drop();
});
