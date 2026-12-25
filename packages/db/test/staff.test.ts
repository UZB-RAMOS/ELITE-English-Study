import { randomUUID } from 'node:crypto';
import { economyConfig as eco } from '@voyage/shared';
import { verify } from '@node-rs/argon2';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  adjustBalance,
  advanceOrder,
  answerExtraClass,
  broadcast,
  buyProduct,
  cancelExtraClass,
  checkUsers,
  closeDataRequest,
  createUsers,
  giveAccess,
  erasePerson,
  exportPerson,
  getBalances,
  getChildReport,
  getClassReport,
  getFlags,
  linkParent,
  planSessions,
  requestData,
  requestExtraClass,
  savePrivacy,
  setFlag,
  updateUser,
  type Staff,
} from '../src';
import { open } from './world';

const { db, user, branch, titles, school } = open(inject('databaseUrl'));
afterAll(() => db.$disconnect());
const denied = { code: 'NOT_ALLOWED' };
let home: { id: string }, away: { id: string }, admin: Staff, manager: Staff;
beforeEach(async () => {
  [home, away] = [await branch(), await branch()];
  admin = await user('SUPER_ADMIN');
  manager = await user('BRANCH_ADMIN', home.id);
});
const draft = (branchId: string, role: Staff['role'] = 'STUDENT') => ({ login: randomUUID(), surname: 'Demo', name: 'Yangi', role, branchId });

describe('accounts', () => {
  it('branch admins create students of their branch only and never their equals', async () => {
    const [made] = await createUsers(db, manager, [draft(home.id)]);
    const row = await db.user.findUniqueOrThrow({ where: { loginKey: made!.login } });
    expect(row).toMatchObject({ mustChangePassword: true, placement: 'NEEDED', publicName: 'Yangi D.' });
    expect(await verify(row.passwordHash, made!.password)).toBe(true);
    await expect(createUsers(db, manager, [draft(away.id)])).rejects.toMatchObject(denied);
    await expect(createUsers(db, manager, [draft(home.id, 'SUPER_ADMIN')])).rejects.toMatchObject(denied);
    await expect(createUsers(db, await user('TEACHER', home.id), [draft(home.id)])).rejects.toMatchObject(denied);
  });
  it('a dry run names the problem of each row and writes nothing', async () => {
    const taken = await user('STUDENT', home.id);
    const twice = draft(home.id);
    const rows = [draft(home.id), { ...draft(home.id), login: taken.login }, twice, twice, { ...draft(home.id), groupId: 'nope' }, draft(away.id)];
    expect(await checkUsers(db, manager, rows)).toEqual([null, 'LOGIN_TAKEN', null, 'LOGIN_REPEATED', 'GROUP_UNKNOWN', 'NOT_ALLOWED']);
    expect(await db.user.count({ where: { login: rows[0]!.login } })).toBe(0);
    await expect(createUsers(db, admin, [twice, twice])).rejects.toMatchObject({ code: 'ALREADY_DONE' });
    expect(await db.user.count({ where: { login: twice.login } })).toBe(0);
  });
  it('a password reset ends every session; nobody can lock themselves out', async () => {
    const student = await user('STUDENT', home.id);
    await db.session.create({ data: { userId: student.id, tokenHash: randomUUID(), expiresAt: new Date(Date.now() + 1e6) } });
    await giveAccess(db, manager, student.id);
    expect(await db.session.count({ where: { userId: student.id } })).toBe(0);
    await expect(giveAccess(db, manager, (await user('STUDENT', away.id)).id)).rejects.toMatchObject(denied);
    await expect(giveAccess(db, manager, admin.id)).rejects.toMatchObject(denied);
    const self = { surname: 'Demo', name: 'A', phone: null, role: 'SUPER_ADMIN' as const, branchId: null, active: false, groupIds: [] };
    await expect(updateUser(db, admin, admin.id, self)).rejects.toMatchObject(denied);
    expect(await db.auditLog.count({ where: { actorId: manager.id, action: 'RESET_PASSWORD' } })).toBe(1);
  });
  it('staff choose the login and the password, for a new account and for an old one', async () => {
    const chosen = { ...draft(home.id), password: `parol-${randomUUID()}` };
    expect(await createUsers(db, manager, [chosen])).toEqual([{ login: chosen.login, password: chosen.password }]);
    const { id } = await db.user.findUniqueOrThrow({ where: { loginKey: chosen.login } });
    const next = { login: `Yangi-${randomUUID().slice(0, 8)}`, password: `boshqa-${randomUUID()}` };
    expect(await giveAccess(db, manager, id, next)).toEqual(next);
    const row = await db.user.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ login: next.login, loginKey: next.login.toLowerCase(), mustChangePassword: true });
    expect(await verify(row.passwordHash, next.password)).toBe(true);
    // Somebody else's login is refused, and then the password stays too.
    const other = await user('STUDENT', home.id);
    await expect(giveAccess(db, manager, id, { login: other.login })).rejects.toMatchObject({ code: 'LOGIN_TAKEN' });
    expect((await db.user.findUniqueOrThrow({ where: { id } })).passwordHash).toBe(row.passwordHash);
    // The log names the change of the login and never a password.
    const log = JSON.stringify(await db.auditLog.findMany({ where: { targetId: id } }));
    expect(log).toContain(next.login);
    expect(log).not.toContain(next.password);
    expect(log).not.toContain(chosen.password);
  });
  it('a new parent is linked to a child of the same branch', async () => {
    const [mine, strange] = [await user('STUDENT', home.id), await user('STUDENT', away.id)];
    const parent = (childLogin: string) => ({ ...draft(home.id, 'PARENT'), childLogin });
    const rows = [parent(mine.login), parent(strange.login), { ...draft(home.id), childLogin: mine.login }];
    expect(await checkUsers(db, manager, rows)).toEqual([null, 'CHILD_UNKNOWN', 'CHILD_UNKNOWN']);
    await createUsers(db, manager, [rows[0]!]);
    expect(await db.parentLink.findMany({ where: { childId: mine.id }, select: { parent: { select: { login: true } } } })).toEqual([
      { parent: { login: rows[0]!.login } },
    ]);
    await expect(createUsers(db, manager, [rows[1]!])).rejects.toMatchObject(denied);
    expect(await db.user.count({ where: { login: rows[1]!.login } })).toBe(0);
  });
  it('a parent sees only linked children', async () => {
    const { student, home: place } = await school();
    const parent = await user('PARENT', place.id);
    await expect(getChildReport(db, parent.id, student.id)).rejects.toMatchObject(denied);
    await expect(linkParent(db, manager, parent.id, student.id, true)).rejects.toMatchObject(denied);
    await linkParent(db, admin, parent.id, student.id, true);
    expect(await getChildReport(db, parent.id, student.id)).toMatchObject({ present: 0, lessons: 0, coins: 0 });
  });
});

it('orders move forward once and only inside the branch', async () => {
  const student = await user('STUDENT', home.id);
  const adjust = (staff: Staff, amount: number, requestKey: string) =>
    adjustBalance(db, staff, { login: student.login, currency: 'COIN', amount, note: 'test', requestKey });
  await adjust(admin, 50, 'a');
  await adjust(admin, 50, 'a');
  expect((await getBalances(db, student.id)).COIN).toBe(50);
  await expect(adjust(admin, -60, 'b')).rejects.toMatchObject({ code: 'INSUFFICIENT_BALANCE' });
  await expect(adjust(manager, 5, 'c')).rejects.toMatchObject(denied);
  const product = await db.product.create({ data: { sku: randomUUID(), kind: 'PHYSICAL', ...titles('Notebook'), art: 'x', price: 10, stock: 1 } });
  const order = await buyProduct(db, { userId: student.id, productId: product.id, requestKey: 'x' }, eco);
  await expect(advanceOrder(db, await user('BRANCH_ADMIN', away.id), order.id, 'READY')).rejects.toMatchObject(denied);
  await advanceOrder(db, manager, order.id, 'READY');
  await expect(advanceOrder(db, manager, order.id, 'READY')).rejects.toMatchObject({ code: 'INVALID_STATE' });
  await advanceOrder(db, manager, order.id, 'HANDED_OVER');
  expect(await db.notification.count({ where: { userId: student.id, type: 'ORDER' } })).toBe(2);
});

it('sessions continue the course, reports and broadcasts stay inside the circle of the sender', async () => {
  const w = await school();
  const stranger = await user('TEACHER', w.home.id);
  const boss: Staff = { id: (await user('BRANCH_ADMIN', w.home.id)).id, role: 'BRANCH_ADMIN', branchId: w.home.id };
  const now = new Date('2026-12-19T05:00:00Z');
  expect(await planSessions(db, w.staff, w.group.id, 1, now)).toBe(2);
  expect(await planSessions(db, w.staff, w.group.id, 4, now)).toBe(1);
  await expect(planSessions(db, stranger, w.group.id, 1, now)).rejects.toMatchObject(denied);
  const sessions = await db.lessonSession.findMany({ where: { groupId: w.group.id }, orderBy: { startsAt: 'asc' } });
  expect(sessions.map((s) => s.startsAt.toISOString().slice(0, 16))).toEqual(['2026-12-21T11:20', '2026-12-23T11:20', '2026-12-28T11:20']);
  expect(sessions.map((s) => s.lessonId)).toEqual(w.lessons.map((l) => l.id));
  expect((await getClassReport(db, w.staff, w.group.id)).lines).toMatchObject([{ id: w.student.id, lessons: 0, words: 0, missed: 0 }]);
  await expect(getClassReport(db, stranger, w.group.id)).rejects.toMatchObject(denied);
  await expect(getClassReport(db, { id: w.student.id, role: 'STUDENT', branchId: w.home.id }, w.group.id)).rejects.toMatchObject(denied);

  await db.user.update({ where: { id: (await user('STUDENT', w.home.id)).id }, data: { mutedTypes: ['BROADCAST'] } });
  const message = { title: 'T', text: 'X', type: 'BROADCAST' as const, branchId: w.home.id, groupId: null, href: null };
  expect(await broadcast(db, boss, message)).toBe(1);
  await expect(broadcast(db, boss, { ...message, branchId: null })).rejects.toMatchObject(denied);
  await expect(broadcast(db, w.staff, message)).rejects.toMatchObject(denied);
});

it('an extra class is asked by a student and answered by the own teacher', async () => {
  const w = await school();
  const hour = (n: number) => new Date(Date.now() + n * 3_600_000);
  const ask = (n: number) => requestExtraClass(db, w.student.id, { topic: 'Articles', startsAt: hour(n) });
  await expect(ask(-1)).rejects.toMatchObject({ code: 'TOO_LATE' });
  const { id } = await ask(24);
  await expect(ask(24.5)).rejects.toMatchObject({ code: 'TIME_CONFLICT' });
  await expect(answerExtraClass(db, await user('TEACHER', w.home.id), id, { state: 'APPROVED', reply: '' })).rejects.toMatchObject(denied);
  await answerExtraClass(db, w.staff, id, { state: 'APPROVED', reply: 'Room 3' });
  await expect(answerExtraClass(db, w.staff, id, { state: 'DECLINED', reply: '' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  await expect(cancelExtraClass(db, (await user()).id, id)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  await cancelExtraClass(db, w.student.id, id);
  expect(await db.notification.count({ where: { userId: w.student.id, type: 'LESSON' } })).toBe(1);
});

describe('privacy', () => {
  it('the public name follows the choice of the student', async () => {
    const student = await user('STUDENT', home.id);
    const save = (nameMode: 'INITIAL' | 'INITIALS' | 'NICKNAME', nickname: string | null = null) =>
      savePrivacy(db, student.id, { nameMode, nickname, publicProfile: false });
    expect(await save('INITIALS')).toEqual({ publicName: 'A. D.' });
    await expect(save('NICKNAME')).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(save('NICKNAME', '+998901234567')).rejects.toMatchObject({ code: 'TEXT_REJECTED' });
    expect(await save('NICKNAME', 'Bookworm')).toEqual({ publicName: 'Bookworm' });
  });
  it('data can be exported and erased only by the owner or a super admin, and the ledger survives', async () => {
    const { student, lessons, staff } = await school();
    await adjustBalance(db, admin, { login: student.login, currency: 'COIN', amount: 9, note: 'x', requestKey: 'e' });
    await db.homeworkSubmission.create({ data: { assignmentId: lessons[1]!.assignments[0]!.id, userId: student.id, text: 'private', fileKey: 'f1' } });
    const own = await exportPerson(db, { id: student.id, role: 'STUDENT', branchId: null }, student.id);
    expect(JSON.stringify(own)).not.toContain('passwordHash');
    expect(own.homeworkSubmissions).toHaveLength(1);
    await expect(exportPerson(db, staff, student.id)).rejects.toMatchObject(denied);
    const { id } = await requestData(db, student.id, 'DELETE');
    await expect(requestData(db, student.id, 'DELETE')).rejects.toMatchObject({ code: 'ALREADY_DONE' });
    await expect(closeDataRequest(db, manager, id, 'DONE')).rejects.toMatchObject(denied);
    await expect(erasePerson(db, staff, student.id)).rejects.toMatchObject(denied);
    expect(await erasePerson(db, admin, student.id)).toEqual(['f1']);
    const left = await db.user.findUniqueOrThrow({ where: { id: student.id } });
    expect(left).toMatchObject({ active: false, phone: null, publicName: '—' });
    expect(left.login).not.toBe(student.login);
    expect(await db.ledgerEntry.count({ where: { userId: student.id } })).toBe(1);
  });
});

it('only a super admin switches a section off', async () => {
  await expect(setFlag(db, manager, 'battle', false)).rejects.toMatchObject(denied);
  await setFlag(db, admin, 'battle', false);
  expect(await getFlags(db)).toMatchObject({ battle: false, blog: true });
  await setFlag(db, admin, 'battle', true);
  expect((await getFlags(db)).battle).toBe(true);
});
