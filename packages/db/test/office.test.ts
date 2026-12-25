import { randomUUID } from 'node:crypto';
import { economyConfig as eco } from '@voyage/shared';
import { afterAll, describe, expect, inject, it } from 'vitest';
import {
  checkUsers,
  createUsers,
  getDebtors,
  getGroupAttendance,
  getIncome,
  markAttendance,
  markRefunded,
  moveSession,
  nextLogin,
  recordManualPayment,
  remindDebtors,
  type Staff,
} from '../src';
import { open } from './world';

const { db, user, school } = open(inject('databaseUrl'));
afterAll(() => db.$disconnect());
const denied = { code: 'NOT_ALLOWED' };
const DAY = 86_400_000;
const pay = (staff: Staff, userId: string, amountSom: number, now = new Date()) =>
  recordManualPayment(db, staff, { userId, amountSom, note: 'cash', requestKey: randomUUID() }, eco, now);

describe('debts', () => {
  it('lists who owes, follows payments and stays inside the branch', async () => {
    const [here, there] = [await school(), await school()];
    const manager = await user('BRANCH_ADMIN', here.home.id);
    expect(await getDebtors(db, manager)).toMatchObject([{ id: here.student.id, groups: [here.group.code], monthly: 600_000, due: 600_000, paidAt: null }]);
    await pay(manager, here.student.id, 200_000);
    expect(await getDebtors(db, manager)).toMatchObject([{ due: 400_000, paidAt: expect.any(Date) }]);
    await pay(manager, here.student.id, 400_000);
    expect(await getDebtors(db, manager)).toEqual([]);
    // Next month everybody owes again.
    expect(await getDebtors(db, manager, new Date(Date.now() + 32 * DAY))).not.toEqual([]);
    const all = (await getDebtors(db, await user('SUPER_ADMIN'))).map((row) => row.id);
    expect(all).toContain(there.student.id);
    expect(all).not.toContain(here.student.id);
    await expect(getDebtors(db, here.staff)).rejects.toMatchObject(denied);
    await expect(getDebtors(db, await user('BRANCH_ADMIN'))).rejects.toMatchObject(denied);
  });
  it('reminds a student once a day and only about a real debt', async () => {
    const { home, student, staff } = await school();
    const manager = await user('BRANCH_ADMIN', home.id);
    expect(await remindDebtors(db, manager, student.id)).toBe(1);
    await expect(remindDebtors(db, manager, null)).rejects.toMatchObject({ code: 'ALREADY_DONE' });
    expect(await db.notification.findMany({ where: { userId: student.id } })).toMatchObject([{ type: 'TUITION', params: { state: 'DUE', som: 600_000 } }]);
    expect(await db.auditLog.count({ where: { actorId: manager.id, action: 'REMIND' } })).toBe(1);
    await expect(remindDebtors(db, await user('BRANCH_ADMIN', (await school()).home.id), student.id)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(remindDebtors(db, staff, student.id)).rejects.toMatchObject(denied);
    await pay(manager, student.id, 600_000);
    await expect(remindDebtors(db, manager, student.id)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});

it('income is counted by month of the branch without returned money', async () => {
  const { home, student, staff } = await school();
  const [manager, admin] = [await user('BRANCH_ADMIN', home.id), await user('SUPER_ADMIN')];
  const now = new Date('2026-12-20T10:00:00Z');
  await pay(manager, student.id, 300_000, now);
  // Still 30 November in London, already December in Tashkent.
  await pay(manager, student.id, 50_000, new Date('2026-11-30T20:00:00Z'));
  await pay(manager, student.id, 100_000, new Date('2026-10-05T10:00:00Z'));
  await pay(manager, student.id, 70_000, now);
  const returned = await db.payment.findFirstOrThrow({ where: { userId: student.id, amountSom: 70_000 } });
  await markRefunded(db, admin, returned.id, 'returned', eco);
  expect(await getIncome(db, manager, 3, now)).toEqual({
    months: [
      { month: '2026-10', som: 100_000 },
      { month: '2026-11', som: 0 },
      { month: '2026-12', som: 350_000 },
    ],
    today: 300_000,
    paymentsToday: 1,
  });
  expect((await getIncome(db, admin, 1, now)).months[0]!.som).toBeGreaterThanOrEqual(350_000);
  await expect(getIncome(db, staff)).rejects.toMatchObject(denied);
});

it('new students get the next free ID; a phone number belongs to one person', async () => {
  const { home } = await school();
  const manager = await user('BRANCH_ADMIN', home.id);
  const login = await nextLogin(db);
  expect(login).toMatch(/^EL\d{4,}$/);
  const phone = `+998${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
  const draft = { login, surname: 'Demo', name: 'Yangi', role: 'STUDENT' as const, branchId: home.id, phone };
  expect(await createUsers(db, manager, [draft])).toMatchObject([{ login }]);
  expect(await db.user.findUniqueOrThrow({ where: { phone } })).toMatchObject({ login });
  const next = await nextLogin(db);
  expect(Number(next.slice(2))).toBe(Number(login.slice(2)) + 1);
  expect(await checkUsers(db, manager, [{ ...draft, login: next }])).toEqual(['PHONE_TAKEN']);
  await expect(createUsers(db, manager, [{ ...draft, login: next }])).rejects.toMatchObject({ code: 'ALREADY_DONE' });
  // Every role has logins of its own.
  const teacher = await nextLogin(db, 'TEACHER');
  expect(teacher).toMatch(/^ustoz\d+$/);
  await createUsers(db, manager, [{ ...draft, login: teacher, role: 'TEACHER', phone: null }]);
  expect(await nextLogin(db, 'TEACHER')).toBe(`ustoz${Number(teacher.slice(5)) + 1}`);
});

describe('timetable', () => {
  const at = (days: number, hour = 10) => new Date(Math.floor(Date.now() / DAY + days) * DAY + hour * 3_600_000);
  const lesson = (groupId: string, lessonId: string, startsAt: Date) =>
    db.lessonSession.create({ data: { groupId, lessonId, startsAt, endsAt: new Date(startsAt.getTime() + 90 * 60_000) } });
  it('a lesson moves with its length, tells the group and never lands on another lesson', async () => {
    const { home, student, staff, group, lessons } = await school();
    const manager = await user('BRANCH_ADMIN', home.id);
    const [first, second] = [await lesson(group.id, lessons[0]!.id, at(2)), await lesson(group.id, lessons[1]!.id, at(4))];
    await expect(moveSession(db, manager, first.id, at(4, 11))).rejects.toMatchObject({ code: 'TIME_CONFLICT' });
    await expect(moveSession(db, manager, first.id, at(-1))).rejects.toMatchObject({ code: 'TOO_LATE' });
    await expect(moveSession(db, staff, first.id, at(3))).rejects.toMatchObject(denied);
    await expect(moveSession(db, await user('BRANCH_ADMIN', (await school()).home.id), first.id, at(3))).rejects.toMatchObject(denied);
    await moveSession(db, manager, first.id, at(3));
    expect(await db.lessonSession.findUniqueOrThrow({ where: { id: first.id } })).toMatchObject({
      startsAt: at(3),
      endsAt: new Date(at(3).getTime() + 90 * 60_000),
    });
    expect(await db.notification.findMany({ where: { userId: student.id } })).toMatchObject([{ type: 'LESSON', params: { state: 'MOVED', titleUz: 'L1' } }]);
    // The teacher cannot be in two groups at once.
    const twin = await db.group.create({
      data: { code: randomUUID(), courseId: group.courseId, branchId: home.id, teacherId: staff.id, startTime: '10:00', monthlySom: 1 },
    });
    await expect(moveSession(db, manager, (await lesson(twin.id, lessons[0]!.id, at(6))).id, second.startsAt)).rejects.toMatchObject({ code: 'TIME_CONFLICT' });
  });
  it('a marked lesson stays; the share of present marks is counted by group', async () => {
    const { home, student, staff, group, lessons } = await school();
    const manager = await user('BRANCH_ADMIN', home.id);
    expect(await getGroupAttendance(db, manager, at(-14))).toEqual([{ id: group.id, code: group.code, students: 1, percent: null }]);
    const states = ['PRESENT', 'PRESENT', 'ABSENT'] as const;
    for (const [index, state] of states.entries()) {
      const session = await lesson(group.id, lessons[index]!.id, at(-index - 1));
      await markAttendance(db, staff, { sessionId: session.id, userId: student.id, state }, eco);
      if (!index) await expect(moveSession(db, manager, session.id, at(3))).rejects.toMatchObject({ code: 'INVALID_STATE' });
    }
    expect(await getGroupAttendance(db, staff, at(-14))).toMatchObject([{ percent: 67 }]);
  });
});
