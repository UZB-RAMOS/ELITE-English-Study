import { dayKey, publicNameOf, searchKey, temporaryPassword, TITLES, weekdayIndex, type EconomyConfig } from '@voyage/shared';
import { hash } from '@node-rs/argon2';
import { groupScope, type Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { Currency, Role } from './generated/prisma/enums';
import { getBalances, lockUser, postLedger } from './ledger';
import { notify } from './notifications';

const RANK: Record<Role, number> = { STUDENT: 0, PARENT: 0, TEACHER: 1, BRANCH_ADMIN: 2, SUPER_ADMIN: 3 };
/** Admins manage everybody, branch admins only lower roles inside their own branch. */
const assertManages = (staff: Staff, target: { role: Role; branchId: string | null }) => {
  const allowed =
    staff.role === 'SUPER_ADMIN' ||
    (staff.role === 'BRANCH_ADMIN' && staff.branchId !== null && target.branchId === staff.branchId && RANK[target.role] < RANK.BRANCH_ADMIN);
  if (!allowed) throw new DomainError('NOT_ALLOWED');
};

export interface NewUser {
  login: string;
  surname: string;
  name: string;
  role: Role;
  branchId: string | null;
  groupId?: string | null;
  phone?: string | null;
  /** Written by the member of staff; without it one is made up. */
  password?: string;
  /** A new parent sees the results of this student at once. */
  childLogin?: string | null;
}
export type RowProblem = 'LOGIN_TAKEN' | 'LOGIN_REPEATED' | 'PHONE_TAKEN' | 'GROUP_UNKNOWN' | 'CHILD_UNKNOWN' | 'NOT_ALLOWED';
const childScope = (staff: Staff, user: NewUser) => ({
  loginKey: searchKey(user.childLogin ?? ''),
  role: 'STUDENT' as const,
  ...(staff.role !== 'SUPER_ADMIN' && { branchId: staff.branchId ?? '-' }),
});
/** The dry run of an import: what is wrong with each row, before anything is written. */
export const checkUsers = async (db: Db, staff: Staff, input: NewUser[]): Promise<(RowProblem | null)[]> => {
  const keys = input.map((user) => searchKey(user.login));
  const taken = new Set((await db.user.findMany({ where: { loginKey: { in: keys } }, select: { loginKey: true } })).map((row) => row.loginKey));
  const phones = input.flatMap((user) => user.phone ?? []);
  const known = new Set((await db.user.findMany({ where: { phone: { in: phones } }, select: { phone: true } })).map((row) => row.phone));
  const wanted = input.flatMap((user) => user.groupId ?? []);
  const groups = new Set((await db.group.findMany({ where: { id: { in: wanted }, ...groupScope(staff) }, select: { id: true } })).map((row) => row.id));
  const orphans = new Set<NewUser>();
  for (const user of input) if (user.childLogin && (user.role !== 'PARENT' || !(await db.user.count({ where: childScope(staff, user) })))) orphans.add(user);
  return input.map((user, index) => {
    if (taken.has(keys[index]!)) return 'LOGIN_TAKEN';
    if (keys.indexOf(keys[index]!) !== index) return 'LOGIN_REPEATED';
    if (user.phone && (known.has(user.phone) || phones.indexOf(user.phone) !== phones.lastIndexOf(user.phone))) return 'PHONE_TAKEN';
    if (user.groupId && !groups.has(user.groupId)) return 'GROUP_UNKNOWN';
    if (orphans.has(user)) return 'CHILD_UNKNOWN';
    try {
      assertManages(staff, user);
      return null;
    } catch {
      return 'NOT_ALLOWED';
    }
  });
};
export const createUsers = async (db: Db, staff: Staff, input: NewUser[]) => {
  const prepared = await Promise.all(
    input.map(async (user) => {
      assertManages(staff, user);
      const password = user.password ?? temporaryPassword();
      return { ...user, password, passwordHash: await hash(password) };
    }),
  );
  return db.$transaction(async (tx) => {
    const created: { login: string; password: string }[] = [];
    for (const { groupId, password, childLogin, ...user } of prepared) {
      const loginKey = searchKey(user.login);
      if (await tx.user.count({ where: { OR: [{ loginKey }, ...(user.phone ? [{ phone: user.phone }] : [])] } })) throw new DomainError('ALREADY_DONE');
      if (groupId && !(await tx.group.count({ where: { id: groupId, ...groupScope(staff) } }))) throw new DomainError('NOT_ALLOWED');
      const child = childLogin ? await tx.user.findFirst({ where: childScope(staff, { ...user, childLogin }), select: { id: true } }) : null;
      if (childLogin && (!child || user.role !== 'PARENT')) throw new DomainError('NOT_ALLOWED');
      const row = await tx.user.create({
        data: {
          ...user,
          loginKey,
          nameKey: searchKey(`${user.surname} ${user.name}`),
          publicName: publicNameOf({ ...user, nameMode: 'INITIAL', nickname: null }),
          placement: user.role === 'STUDENT' ? 'NEEDED' : 'SKIPPED',
          mustChangePassword: true,
          ...(groupId && { enrollments: { create: { groupId } } }),
        },
      });
      if (child) await tx.parentLink.create({ data: { parentId: row.id, childId: child.id } });
      await audit(tx, {
        actorId: staff.id,
        action: 'CREATE',
        targetType: 'User',
        targetId: row.id,
        after: { login: user.login, role: user.role, branchId: user.branchId, groupId: groupId ?? null, ...(child && { childId: child.id }) },
      });
      created.push({ login: user.login, password });
    }
    return created;
  });
};

const findManaged = async (tx: Db | Tx, staff: Staff, userId: string) => {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true, login: true, role: true, branchId: true, surname: true, name: true, phone: true, active: true, nameMode: true, nickname: true },
  });
  if (!user) throw new DomainError('NOT_FOUND');
  assertManages(staff, user);
  return user;
};

/** A new password, and a new login if one is given. Old sessions end at once, so a lost account is safe as soon as staff press the button. */
export const giveAccess = async (db: Db, staff: Staff, userId: string, given: { login?: string; password?: string } = {}) => {
  const before = await findManaged(db, staff, userId);
  const { login = before.login, password = temporaryPassword() } = given;
  const [loginKey, passwordHash] = [searchKey(login), await hash(password)];
  await db.$transaction(async (tx) => {
    if (await tx.user.count({ where: { loginKey, id: { not: userId } } })) throw new DomainError('LOGIN_TAKEN');
    await tx.user.update({ where: { id: userId }, data: { login, loginKey, passwordHash, mustChangePassword: true } });
    await tx.session.deleteMany({ where: { userId } });
    const renamed = login !== before.login && { before: { login: before.login }, after: { login } };
    await audit(tx, { actorId: staff.id, action: 'RESET_PASSWORD', targetType: 'User', targetId: userId, ...renamed });
  });
  return { login, password };
};

export interface UserChanges {
  surname: string;
  name: string;
  phone: string | null;
  role: Role;
  branchId: string | null;
  active: boolean;
  groupIds: string[];
}
export const updateUser = (db: Db, staff: Staff, userId: string, { groupIds, ...changes }: UserChanges) =>
  db.$transaction(async (tx) => {
    const before = await findManaged(tx, staff, userId);
    assertManages(staff, changes);
    if (staff.id === userId && (!changes.active || changes.role !== before.role)) throw new DomainError('NOT_ALLOWED');
    if (changes.phone && (await tx.user.count({ where: { phone: changes.phone, id: { not: userId } } }))) throw new DomainError('ALREADY_DONE');
    const groups = await tx.group.findMany({ where: { id: { in: groupIds }, ...groupScope(staff) }, select: { id: true } });
    if (groups.length !== new Set(groupIds).size) throw new DomainError('NOT_ALLOWED');
    await tx.user.update({
      where: { id: userId },
      data: { ...changes, nameKey: searchKey(`${changes.surname} ${changes.name}`), publicName: publicNameOf({ ...before, ...changes }) },
    });
    if (!changes.active) await tx.session.deleteMany({ where: { userId } });
    await tx.enrollment.updateMany({ where: { userId, groupId: { notIn: groupIds }, group: groupScope(staff) }, data: { active: false } });
    for (const groupId of groupIds)
      await tx.enrollment.upsert({ where: { userId_groupId: { userId, groupId } }, create: { userId, groupId }, update: { active: true } });
    await audit(tx, { actorId: staff.id, action: 'UPDATE', targetType: 'User', targetId: userId, before, after: { ...changes, groupIds } });
  });

/** Adds lesson dates for the next weeks: the group continues with the first lesson that has no date yet. */
export const planSessions = (db: Db, staff: Staff, groupId: string, weeks: number, now = new Date()) =>
  db.$transaction(async (tx) => {
    const group = await tx.group.findFirst({
      where: { id: groupId, ...groupScope(staff) },
      include: {
        sessions: { select: { lessonId: true, startsAt: true } },
        course: { include: { modules: { orderBy: { order: 'asc' }, include: { lessons: { orderBy: { order: 'asc' }, select: { id: true } } } } } },
      },
    });
    if (!group) throw new DomainError('NOT_ALLOWED');
    const used = new Set(group.sessions.map((session) => session.lessonId));
    const lessons = group.course.modules.flatMap((module) => module.lessons).filter((lesson) => !used.has(lesson.id));
    const last = Math.max(now.getTime(), ...group.sessions.map((session) => session.startsAt.getTime()));
    const start = Date.parse(`${dayKey(new Date(last))}T00:00:00+05:00`) + 86_400_000;
    const rows = [];
    for (let day = 0; day < weeks * 7 && rows.length < lessons.length; day += 1) {
      const date = new Date(start + day * 86_400_000);
      if (!group.weekdays.includes(weekdayIndex(date))) continue;
      const startsAt = new Date(`${dayKey(date)}T${group.startTime}:00+05:00`);
      rows.push({ groupId, lessonId: lessons[rows.length]!.id, startsAt, endsAt: new Date(startsAt.getTime() + group.minutes * 60_000) });
    }
    await tx.lessonSession.createMany({ data: rows, skipDuplicates: true });
    await audit(tx, { actorId: staff.id, action: 'PLAN', targetType: 'Group', targetId: groupId, after: { added: rows.length, weeks } });
    return rows.length;
  });

/** Moves an order forward. Cancelling goes through `cancelPurchase`, which also returns coins and stock. */
export const advanceOrder = (db: Db, staff: Staff, purchaseId: string, to: 'READY' | 'HANDED_OVER') =>
  db.$transaction(async (tx) => {
    const order = await tx.purchase.findFirst({
      where: { id: purchaseId, product: { kind: 'PHYSICAL' }, ...(staff.role === 'SUPER_ADMIN' ? {} : { user: { branchId: staff.branchId } }) },
      include: { product: { select: TITLES } },
    });
    if (!order) throw new DomainError('NOT_ALLOWED');
    const changed = await tx.purchase.updateMany({
      where: { id: purchaseId, state: to === 'READY' ? 'ACCEPTED' : { in: ['ACCEPTED', 'READY'] } },
      data: { state: to },
    });
    if (!changed.count) throw new DomainError('INVALID_STATE');
    await audit(tx, { actorId: staff.id, action: to, targetType: 'Purchase', targetId: purchaseId });
    await notify(tx, {
      userId: order.userId,
      type: 'ORDER',
      params: { ...order.product, state: to },
      href: '/shop/history',
      key: `order:${purchaseId}:${to}`,
    });
  });

/** A correction by an admin. It cannot make a balance negative and always carries a reason. */
export const adjustBalance = (db: Db, staff: Staff, input: { login: string; currency: Currency; amount: number; note: string; requestKey: string }) =>
  db.$transaction(async (tx) => {
    if (staff.role !== 'SUPER_ADMIN') throw new DomainError('NOT_ALLOWED');
    const user = await tx.user.findUnique({ where: { loginKey: searchKey(input.login) }, select: { id: true, role: true } });
    if (!user || user.role !== 'STUDENT') throw new DomainError('NOT_FOUND');
    await lockUser(tx, user.id);
    const before = (await getBalances(tx, user.id))[input.currency];
    const posted = await postLedger(tx, {
      userId: user.id,
      currency: input.currency,
      amount: input.amount,
      reason: 'ADJUSTMENT',
      note: input.note,
      actorId: staff.id,
      key: `adjust:${staff.id}:${input.requestKey}`,
    });
    if (!posted) return;
    await audit(tx, {
      actorId: staff.id,
      action: 'ADJUST',
      targetType: 'User',
      targetId: user.id,
      before: { [input.currency]: before },
      after: { [input.currency]: before + input.amount, note: input.note },
    });
  });

export interface BroadcastInput {
  title: string;
  text: string;
  type: 'BROADCAST' | 'TUITION' | 'EVENT';
  branchId: string | null;
  groupId: string | null;
  href: string | null;
}
/** One insert for everybody who has not muted this kind of message. Returns the number of readers. */
export const broadcast = (db: Db, staff: Staff, { title, text, type, branchId, groupId, href }: BroadcastInput) =>
  db.$transaction(async (tx) => {
    if (staff.role !== 'SUPER_ADMIN' && (staff.role !== 'BRANCH_ADMIN' || branchId !== staff.branchId)) throw new DomainError('NOT_ALLOWED');
    if (groupId && !(await tx.group.count({ where: { id: groupId, ...groupScope(staff) } }))) throw new DomainError('NOT_ALLOWED');
    const readers = await tx.user.findMany({
      where: {
        role: 'STUDENT',
        active: true,
        NOT: { mutedTypes: { has: type } },
        ...(branchId && { branchId }),
        ...(groupId && { enrollments: { some: { groupId, active: true } } }),
      },
      select: { id: true },
    });
    await tx.notification.createMany({ data: readers.map((reader) => ({ userId: reader.id, type, params: { title, text }, href })) });
    await audit(tx, {
      actorId: staff.id,
      action: 'BROADCAST',
      targetType: 'Notification',
      targetId: groupId ?? branchId ?? 'all',
      after: { title, text, type, readers: readers.length },
    });
    return readers.length;
  });

/** Students whose coin gain in one day is far above normal. Staff decide what it means. */
export const findCoinAnomalies = (db: Db, limit: number, since: Date) => db.$queryRaw<{ userId: string; day: string; coins: number }[]>`
  SELECT "userId", to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') AS "day", sum("amount")::int AS "coins"
  FROM "LedgerEntry" WHERE "currency" = 'COIN' AND "amount" > 0 AND "reason" NOT IN ('REFUND', 'ADJUSTMENT', 'TEACHER') AND "createdAt" >= ${since}
  GROUP BY 1, 2 HAVING sum("amount") > ${limit} ORDER BY 3 DESC LIMIT 50`;

/** Links a parent account to a child. Both must belong to the circle this member of staff manages. */
export const linkParent = (db: Db, staff: Staff, parentId: string, childId: string, on: boolean) =>
  db.$transaction(async (tx) => {
    const [parent, child] = [await findManaged(tx, staff, parentId), await findManaged(tx, staff, childId)];
    if (parent.role !== 'PARENT' || child.role !== 'STUDENT') throw new DomainError('NOT_ALLOWED');
    if (on) await tx.parentLink.createMany({ data: [{ parentId, childId }], skipDuplicates: true });
    else await tx.parentLink.deleteMany({ where: { parentId, childId } });
    await audit(tx, { actorId: staff.id, action: on ? 'LINK' : 'UNLINK', targetType: 'ParentLink', targetId: childId, after: { parentId } });
  });
/** The consent of a parent is collected by the school on paper; staff record the date here. */
export const setParentConsent = (db: Db, staff: Staff, userId: string, given: boolean, now = new Date()) =>
  db.$transaction(async (tx) => {
    await findManaged(tx, staff, userId);
    await tx.user.update({ where: { id: userId }, data: { parentConsentAt: given ? now : null } });
    await audit(tx, { actorId: staff.id, action: 'PARENT_CONSENT', targetType: 'User', targetId: userId, after: { given } });
  });
