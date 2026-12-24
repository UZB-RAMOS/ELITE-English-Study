import { createDb, setFlag } from '@voyage/db';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import type {} from '../../../packages/db/test/setup';
import { seedContent } from '../../../packages/db/prisma/content';
import { createRealtime } from '../src/server';
import { Client, createStudent, ORIGIN, SECRET } from './client';

const db = createDb(inject('contentUrl'));
let port = 0;
let service: Awaited<ReturnType<typeof createRealtime>>;
beforeAll(async () => {
  await seedContent(db);
  service = await createRealtime({ db, secret: SECRET, origins: [ORIGIN], timing: { grace: 400, result: 5_000 } });
  port = await service.listen(0);
});
afterAll(async () => {
  await service.close();
  await db.$disconnect();
});
const table = (client: Client) => client.last('table')?.table ?? null;
const person = async (role: 'STUDENT' | 'TEACHER' = 'STUDENT') => {
  const user = await createStudent(db, role);
  return { ...user, client: await Client.connect(port, user.token) };
};
const subject = { track: 'KIDS', difficulty: 'EASY' } as const;

it('a live quiz shows the answer only after everyone has answered, and only public names', async () => {
  const [teacher, a, b] = [await person('TEACHER'), await person(), await person()];
  a.client.say({ t: 'table.create', ...subject });
  await a.client.until(() => a.client.last('error')?.code === 'NOT_ALLOWED', 'students cannot host');
  const deck = await db.deck.findUniqueOrThrow({ where: { slug: 'everyday-a1' } });
  teacher.client.say({ t: 'table.create', ...subject, deckId: deck.id });
  await teacher.client.until(() => table(teacher.client) !== null, 'room');
  for (const { client } of [a, b]) client.say({ t: 'table.join', code: table(teacher.client)!.code });
  await teacher.client.until(() => table(teacher.client)!.players.length === 2, 'two players');
  expect(
    table(teacher.client)!
      .players.map((row) => row.name)
      .sort(),
  ).toEqual([a.name, b.name].sort());
  teacher.client.say({ t: 'table.start' });
  const words = await db.word.findMany({ where: { deckId: deck.id } });
  for (let index = 0; index < 10; index += 1) {
    await Promise.all(
      [a, b].map(({ client }) => client.until(() => table(client)?.state?.index === index && table(client)!.state!.phase === 'QUESTION', `question ${index}`)),
    );
    const { prompt, options } = table(a.client)!.state!;
    const right = words.find((word) => word.example.toLowerCase() === prompt.replace('____', word.lemma).toLowerCase())!;
    const option = options.indexOf(right.lemma);
    a.client.say({ t: 'table.act', action: String(option) as '0' });
    await a.client.until(() => table(a.client)!.state!.chosen === option, 'saved');
    expect(table(a.client)!.state!.answer).toBeNull();
    b.client.say({ t: 'table.act', action: String((option + 1) % 4) as '0' });
    await teacher.client.until(() => table(teacher.client)!.state!.phase === 'REVEAL', 'answer');
    teacher.client.say({ t: 'table.act', action: 'next' });
  }
  await a.client.until(() => table(a.client)?.phase === 'DONE', 'done');
  expect(table(a.client)!.winners).toEqual([a.id]);
  await expect.poll(() => db.gameSession.count({ where: { userId: { in: [a.id, b.id] }, game: 'live-quiz', finished: true } })).toBe(2);
});

it('a player who does not come back leaves the quiz; the room closes with its teacher', async () => {
  const [teacher, a, b] = [await person('TEACHER'), await person(), await person()];
  teacher.client.say({ t: 'table.create', ...subject });
  await teacher.client.until(() => table(teacher.client) !== null, 'room');
  for (const { client } of [a, b]) client.say({ t: 'table.join', code: table(teacher.client)!.code });
  await teacher.client.until(() => table(teacher.client)!.players.length === 2, 'two players');
  teacher.client.say({ t: 'table.start' });
  await b.client.until(() => table(b.client)?.phase === 'PLAY', 'start');
  a.client.drop();
  await teacher.client.until(() => table(teacher.client)!.players.some((row) => !row.online), 'offline');
  await teacher.client.until(() => table(teacher.client)!.players.length === 1, 'left');
  teacher.client.say({ t: 'table.leave' });
  await b.client.until(() => b.client.last('table')?.closed === true, 'the room is closed');
});

it('a section that is switched off answers with a refusal', async () => {
  const admin = { id: (await createStudent(db, 'SUPER_ADMIN')).id, role: 'SUPER_ADMIN' as const, branchId: null };
  await setFlag(db, admin, 'battle', false);
  const fresh = await createRealtime({ db, secret: SECRET, origins: [ORIGIN] });
  const client = await Client.connect(await fresh.listen(0), (await createStudent(db)).token);
  client.say({ t: 'battle.join', code: 'ABCDE' });
  await client.until(() => client.last('error')?.code === 'NOT_ALLOWED', 'refusal');
  await setFlag(db, admin, 'battle', true);
  await fresh.close();
});
