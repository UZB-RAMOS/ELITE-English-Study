import { randomUUID } from 'node:crypto';
import { economyConfig as eco } from '@voyage/shared';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  addComment,
  applyProviderEvent,
  cancelPayment,
  createPayment,
  createPost,
  deletePost,
  expirePayments,
  getFeed,
  getTuition,
  isPremium,
  joinEvent,
  leaveEvent,
  markEventAttendance,
  markRefunded,
  moderateItem,
  nextSession,
  quickAmounts,
  recordManualPayment,
  remindEvents,
  remindTuition,
  reportItem,
  setLike,
  setProviderRef,
} from '../src';
import { open } from './world';

const { db, user, branch, titles, school } = open(inject('databaseUrl'));
afterAll(() => db.$disconnect());
const draft = (body = 'I learned ten new words today', extra = {}) => ({ title: '', body, themed: false, link: null, files: [], ...extra });
const feed = async (id: string) => (await getFeed(db, { id, branchId: null }, 'all')).items.map((post) => post.id);

describe('blog', () => {
  let w: Awaited<ReturnType<typeof school>>;
  beforeAll(async () => {
    w = await school();
  });
  it('first posts wait for the own teacher, contact data is refused, the daily limit holds', async () => {
    const [reader, stranger] = [await user(), await user('TEACHER', w.home.id)];
    const post = (body?: string, extra = {}) => createPost(db, w.student.id, draft(body, extra), eco);
    const first = await post();
    expect(first.state).toBe('PENDING');
    expect(await feed(w.student.id)).toContain(first.id);
    expect(await feed(reader.id)).not.toContain(first.id);
    await expect(post('call me: +998 90 123 45 67')).rejects.toMatchObject({ code: 'TEXT_REJECTED' });
    await expect(post('x', { link: 'https://evil.example' })).rejects.toMatchObject({ code: 'TEXT_REJECTED' });
    await expect(moderateItem(db, stranger, 'POST', first.id, 'VISIBLE')).rejects.toThrow();
    await expect(moderateItem(db, reader, 'POST', first.id, 'VISIBLE')).rejects.toThrow();
    await moderateItem(db, w.staff, 'POST', first.id, 'VISIBLE');
    expect(await feed(reader.id)).toContain(first.id);
    for (let i = 1; i < eco.blog.postsPerDay; i += 1) await post(`post ${i}`);
    await expect(post()).rejects.toMatchObject({ code: 'DAILY_LIMIT' });
  });
  it('children are always moderated before anybody sees them', async () => {
    const kids = await school('KIDS');
    const free = { ...eco, blog: { ...eco.blog, heldPosts: 0 } };
    expect((await createPost(db, kids.student.id, draft(), free)).state).toBe('PENDING');
    expect((await createPost(db, (await school()).student.id, draft(), free)).state).toBe('VISIBLE');
    const post = await createPost(db, kids.teacher.id, draft(), eco);
    const comment = (userId: string) => addComment(db, userId, { postId: post.id, parentId: null, body: 'Nice' }, eco);
    expect((await comment(kids.student.id)).state).toBe('PENDING');
    expect((await comment((await school()).student.id)).state).toBe('VISIBLE');
  });
  it('likes count once, replies stay one level deep, a report hides the post', async () => {
    const [author, fan, admin] = [w.teacher, (await school()).student, await user('SUPER_ADMIN')];
    const post = await createPost(db, author.id, draft('Hello', { files: [{ key: 'a/b.webp', mime: 'image/webp' }] }), eco);
    await Promise.all([setLike(db, fan.id, post.id, true), setLike(db, fan.id, post.id, true)]);
    expect((await setLike(db, fan.id, post.id, true)).likeCount).toBe(1);
    expect((await setLike(db, fan.id, post.id, false)).likeCount).toBe(0);
    const top = await addComment(db, fan.id, { postId: post.id, parentId: null, body: 'Great' }, eco);
    const reply = await addComment(db, author.id, { postId: post.id, parentId: top.id, body: 'Thanks' }, eco);
    await expect(addComment(db, fan.id, { postId: post.id, parentId: reply.id, body: 'again' }, eco)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(addComment(db, fan.id, { postId: post.id, parentId: null, body: 'a'.repeat(101) }, eco)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const report = { targetType: 'POST' as const, targetId: post.id, reason: 'RUDE' };
    await expect(reportItem(db, author.id, report, eco)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await reportItem(db, fan.id, report, eco);
    expect((await db.post.findUniqueOrThrow({ where: { id: post.id } })).state).toBe('PENDING');
    await moderateItem(db, admin, 'POST', post.id, 'HIDDEN');
    expect(await db.report.count({ where: { targetId: post.id, state: 'UPHELD' } })).toBe(1);
    await expect(deletePost(db, fan.id, post.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await deletePost(db, author.id, post.id)).toEqual(['a/b.webp']);
    expect(await db.comment.count({ where: { postId: post.id } })).toBe(0);
  });
});

it('the last place goes to one student only; staff of the branch mark who came; one reminder is sent', async () => {
  const home = await branch();
  const event = await db.event.create({
    data: { kind: 'SPEAKING_CLUB', ...titles('Club'), branchId: home.id, startsAt: new Date(Date.now() + 1e7), capacity: 1 },
  });
  const people = [await user(), await user(), await user()];
  const results = await Promise.allSettled(people.map((person) => joinEvent(db, person.id, event.id)));
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  const winner = people[results.findIndex((result) => result.status === 'fulfilled')]!;
  await Promise.all([remindEvents(db), remindEvents(db)]);
  expect(await db.notification.count({ where: { userId: winner.id, key: { startsWith: 'event-soon' } } })).toBe(1);
  await expect(markEventAttendance(db, await user('TEACHER', (await branch()).id), event.id, winner.id, true)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await markEventAttendance(db, await user('TEACHER', home.id), event.id, winner.id, true);
  expect(await db.eventRegistration.count({ where: { eventId: event.id, attended: true } })).toBe(1);
  await leaveEvent(db, winner.id, event.id);
  await expect(leaveEvent(db, winner.id, event.id)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  expect(nextSession({ weekday: 6, startTime: '10:00' }, new Date('2026-12-19T08:00:00Z')).toISOString()).toBe('2026-12-20T05:00:00.000Z');
});

describe('payments', () => {
  it('only a verified provider message makes a payment paid, exactly once and with the right amount', async () => {
    const { student } = await school();
    await db.enrollment.updateMany({ where: { userId: student.id }, data: { createdAt: new Date('2026-11-10T00:00:00Z') } });
    const now = new Date('2026-12-19T08:00:00Z');
    const before = await getTuition(db, student.id, now);
    expect(before).toMatchObject({ due: 1_200_000, monthly: 600_000 });
    expect(quickAmounts(before)).toEqual([600_000, 1_200_000, 1_800_000]);
    const input = { userId: student.id, type: 'TUITION' as const, provider: 'mock', amountSom: 600_000, requestKey: 'r1' };
    const payment = await createPayment(db, input, eco);
    expect(payment.state).toBe('PENDING');
    expect((await createPayment(db, input, eco)).id).toBe(payment.id);
    await setProviderRef(db, payment.id, 'ref-1');
    const event = { eventKey: 'e1', providerRef: 'ref-1', state: 'PAID' as const, amountSom: 600_000 };
    const apply = (change: object = {}) => applyProviderEvent(db, 'mock', { ...event, ...change }, '{}', eco, now);
    expect(await apply({ eventKey: 'e0', amountSom: 1 })).toBe('WRONG_AMOUNT');
    expect((await Promise.all([apply(), apply()])).sort()).toEqual(['APPLIED', 'REPEATED']);
    expect(await apply({ eventKey: 'e2', state: 'CANCELLED' })).toBe('REJECTED');
    expect(await apply({ eventKey: 'e3', providerRef: 'nobody' })).toBe('UNKNOWN');
    expect((await getTuition(db, student.id, now)).due).toBe(600_000);
    expect((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).receiptNo).toMatch(/^20261219-\d{6}$/);
  });
  it('premium costs what the catalogue says and lasts as long as the plan; refunds, cancelling and expiry work', async () => {
    const home = await branch();
    const [student, admin, manager] = [await user('STUDENT', home.id), await user('SUPER_ADMIN'), await user('BRANCH_ADMIN', home.id)];
    const plan = eco.premium.plans[1]!;
    const input = { userId: student.id, type: 'PREMIUM' as const, plan: plan.key, provider: 'mock', amountSom: 1, requestKey: 'p' };
    await expect(createPayment(db, { ...input, plan: 'free', requestKey: 'x' }, eco)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const payment = await createPayment(db, input, eco);
    expect(payment.amountSom).toBe(plan.som);
    await setProviderRef(db, payment.id, 'ref-p');
    await applyProviderEvent(db, 'mock', { eventKey: 'p1', providerRef: 'ref-p', state: 'PAID', amountSom: plan.som }, '{}', eco);
    const until = (await db.subscription.findUniqueOrThrow({ where: { userId: student.id } })).activeUntil;
    expect(Math.round((until.getTime() - Date.now()) / 86_400_000)).toBe(plan.months * 30);
    expect((await db.streakState.findUniqueOrThrow({ where: { userId: student.id } })).shields).toBe(plan.months);
    await expect(markRefunded(db, manager, payment.id, 'test', eco)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await markRefunded(db, admin, payment.id, 'test', eco);
    expect(await isPremium(db, student.id)).toBe(false);

    const cash = { userId: student.id, amountSom: 100_000, note: 'cash', requestKey: 'c' };
    await expect(recordManualPayment(db, await user('BRANCH_ADMIN', (await branch()).id), cash, eco)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await recordManualPayment(db, manager, cash, eco);
    await recordManualPayment(db, manager, cash, eco);
    expect(await db.payment.count({ where: { userId: student.id, provider: 'manual' } })).toBe(1);

    const tuition = (requestKey: string) => createPayment(db, { userId: student.id, type: 'TUITION', provider: 'mock', amountSom: 5_000, requestKey }, eco);
    const [given, old] = [await tuition('given'), await tuition('old')];
    await cancelPayment(db, student.id, given.id);
    await expect(cancelPayment(db, (await user()).id, old.id)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expirePayments(db, eco, new Date(Date.now() + 25 * 3_600_000));
    const closed = await db.payment.findMany({ where: { id: { in: [given.id, old.id] } }, orderBy: { createdAt: 'asc' } });
    expect(closed.map((row) => [row.state, row.closeReason])).toEqual([
      ['CANCELLED', 'STUDENT'],
      ['CANCELLED', 'EXPIRED'],
    ]);
  });
  it('reminds students with a debt on the days of their branch, once', async () => {
    const { student, home } = await school();
    const count = () => db.notification.count({ where: { userId: student.id, type: 'TUITION' } });
    const day = (n: string) => new Date(`2027-01-${n}T06:00:00Z`);
    await remindTuition(db, day('02'));
    expect(await count()).toBe(0);
    await Promise.all([remindTuition(db, day('06')), remindTuition(db, day('06'))]);
    expect(await count()).toBe(1);
    await db.branch.update({ where: { id: home.id }, data: { reminderDays: [] } });
    await remindTuition(db, day('11'));
    expect(await count()).toBe(1);
  });
});

it('keeps payment references unique', async () => {
  const student = await user();
  const make = (requestKey: string) => createPayment(db, { userId: student.id, type: 'TUITION', provider: 'mock', amountSom: 5_000, requestKey }, eco);
  const reference = randomUUID();
  await setProviderRef(db, (await make('1')).id, reference);
  await expect(setProviderRef(db, (await make('2')).id, reference)).rejects.toThrow();
});
