import { BRAND, dayKey, dayStart, formatShortDate, formatTime, searchKey, shiftMonth, TITLES } from '@voyage/shared';
import { groupScope, type Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { Role } from './generated/prisma/enums';
import { notify } from './notifications';
import { owed } from './payments';

/** The work of the front desk: who owes, what came in, the next free ID and a lesson that moves. */

/** Money is seen by admins only: every student for the head administrator, the own branch for a branch administrator. */
export const moneyScope = (staff: Staff) => {
  if (staff.role === 'SUPER_ADMIN') return {};
  if (staff.role === 'BRANCH_ADMIN' && staff.branchId) return { branchId: staff.branchId };
  throw new DomainError('NOT_ALLOWED');
};

export interface Debtor {
  id: string;
  login: string;
  surname: string;
  name: string;
  phone: string | null;
  groups: string[];
  monthly: number;
  due: number;
  paidAt: Date | null;
}
/** Active students whose started months are not covered by paid tuition, the largest debt first. */
export const getDebtors = async (db: Db | Tx, staff: Staff, now = new Date()): Promise<Debtor[]> => {
  const students = await db.user.findMany({
    where: { ...moneyScope(staff), role: 'STUDENT', active: true, enrollments: { some: { active: true } } },
    select: {
      id: true,
      login: true,
      surname: true,
      name: true,
      phone: true,
      enrollments: { where: { active: true }, select: { createdAt: true, group: { select: { code: true, monthlySom: true } } } },
    },
  });
  const paid = await db.payment.groupBy({
    by: ['userId'],
    where: { userId: { in: students.map((row) => row.id) }, type: 'TUITION', state: 'PAID' },
    _sum: { amountSom: true },
    _max: { paidAt: true },
  });
  const byUser = new Map(paid.map((row) => [row.userId, row]));
  return students
    .map(({ enrollments, ...person }) => {
      const money = byUser.get(person.id);
      const { monthly, balance } = owed(enrollments, money?._sum.amountSom ?? 0, now);
      return { ...person, groups: enrollments.map((row) => row.group.code), monthly, due: balance, paidAt: money?._max.paidAt ?? null };
    })
    .filter((row) => row.due > 0)
    .sort((a, b) => b.due - a.due || a.surname.localeCompare(b.surname));
};

/** One message with the amount for one student or for everybody who owes. A student hears about a debt once a day at most. */
export const remindDebtors = (db: Db, staff: Staff, userId: string | null, now = new Date()): Promise<number> =>
  db.$transaction(async (tx) => {
    const debtors = (await getDebtors(tx, staff, now)).filter((row) => !userId || row.id === userId);
    if (!debtors.length) throw new DomainError('INVALID_STATE');
    // The same key as the message of the branch's reminder days, so both together still make one message.
    const keyOf = (id: string) => `tuition:${dayKey(now)}:${id}`;
    const told = new Set(
      (await tx.notification.findMany({ where: { key: { in: debtors.map((row) => keyOf(row.id)) } }, select: { userId: true } })).map((row) => row.userId),
    );
    const fresh = debtors.filter((row) => !told.has(row.id));
    if (!fresh.length) throw new DomainError('ALREADY_DONE');
    for (const { id, due } of fresh) await notify(tx, { userId: id, type: 'TUITION', params: { state: 'DUE', som: due }, href: '/payments', key: keyOf(id) });
    await audit(tx, { actorId: staff.id, action: 'REMIND', targetType: 'Payment', targetId: userId ?? 'all', after: { students: fresh.length } });
    return fresh.length;
  });

/** Paid money by month, the current month last, and the sum of today. Returned payments do not count. */
export const getIncome = async (db: Db, staff: Staff, months = 6, now = new Date()) => {
  const scope = moneyScope(staff);
  const current = dayKey(now).slice(0, 7);
  const names = Array.from({ length: months }, (_, index) => shiftMonth(current, index - months + 1));
  const since = new Date(`${names[0]}-01T00:00:00+05:00`);
  const branchId = 'branchId' in scope ? scope.branchId : null;
  const [rows, today] = await Promise.all([
    db.$queryRaw<{ month: string; som: number }[]>`
      SELECT to_char(p."paidAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM') AS "month", sum(p."amountSom")::float8 AS "som"
      FROM "Payment" p JOIN "User" u ON u."id" = p."userId" AND (${branchId}::text IS NULL OR u."branchId" = ${branchId})
      WHERE p."state" = 'PAID' AND p."paidAt" >= ${since} GROUP BY 1`,
    db.payment.aggregate({ where: { state: 'PAID', paidAt: { gte: dayStart(now) }, user: scope }, _sum: { amountSom: true }, _count: { _all: true } }),
  ]);
  const byMonth = new Map(rows.map((row) => [row.month, row.som]));
  return {
    months: names.map((month) => ({ month, som: byMonth.get(month) ?? 0 })),
    today: today._sum.amountSom ?? 0,
    paymentsToday: today._count._all,
  };
};

/** Share of present marks for each group since a date. A group without marks has no share yet. */
export const getGroupAttendance = async (db: Db, staff: Staff, since: Date) => {
  const groups = await db.group.findMany({
    where: groupScope(staff),
    orderBy: { code: 'asc' },
    select: { id: true, code: true, _count: { select: { enrollments: { where: { active: true } } } } },
  });
  const rows = await db.$queryRaw<{ groupId: string; present: number; marked: number }[]>`
    SELECT s."groupId", (count(*) FILTER (WHERE a."state" = 'PRESENT'))::int AS "present", count(*)::int AS "marked"
    FROM "Attendance" a JOIN "LessonSession" s ON s."id" = a."sessionId"
    WHERE s."groupId" = ANY(${groups.map((group) => group.id)}) AND s."startsAt" >= ${since} GROUP BY 1`;
  const byGroup = new Map(rows.map((row) => [row.groupId, row]));
  return groups.map(({ id, code, _count }) => {
    const found = byGroup.get(id);
    return { id, code, students: _count.enrollments, percent: found ? Math.round((found.present / found.marked) * 100) : null };
  });
};

/** Students have a number of four digits from the start; there are never that many of the others. */
const FIRST = { STUDENT: 1001, PARENT: 1, TEACHER: 1, BRANCH_ADMIN: 1, SUPER_ADMIN: 1 } as const satisfies Record<Role, number>;
/** ASSUMPTION: the school has not named a rule for logins, so new ones are the prefix of the role and the next free number. */
export const nextLogin = async (db: Db, role: Role = 'STUDENT'): Promise<string> => {
  const prefix = searchKey(BRAND.loginPrefix[role]);
  const [row] = await db.$queryRaw<{ last: number | null }[]>`
    SELECT max(substr("loginKey", ${prefix.length + 1}::int)::int) AS "last" FROM "User" WHERE "loginKey" ~ ${`^${prefix}[0-9]{1,8}$`}`;
  return `${BRAND.loginPrefix[role]}${Math.max(FIRST[role], (row?.last ?? 0) + 1)}`;
};

/** Moves a lesson that has not been marked yet. The group and its teacher must be free, and everybody in the group is told. */
export const moveSession = (db: Db, staff: Staff, sessionId: string, startsAt: Date, now = new Date()) =>
  db.$transaction(async (tx) => {
    const row =
      staff.role === 'TEACHER'
        ? null
        : await tx.lessonSession.findFirst({
            where: { id: sessionId, group: groupScope(staff) },
            include: {
              lesson: { select: TITLES },
              group: { select: { teacherId: true, enrollments: { where: { active: true }, select: { userId: true } } } },
              _count: { select: { attendance: true } },
            },
          });
    if (!row) throw new DomainError('NOT_ALLOWED');
    if (row._count.attendance) throw new DomainError('INVALID_STATE');
    if (startsAt <= now) throw new DomainError('TOO_LATE');
    const endsAt = new Date(startsAt.getTime() + row.endsAt.getTime() - row.startsAt.getTime());
    const { teacherId } = row.group;
    const busy = await tx.lessonSession.count({
      where: {
        id: { not: sessionId },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
        OR: [{ groupId: row.groupId }, ...(teacherId ? [{ group: { teacherId } }] : [])],
      },
    });
    if (busy) throw new DomainError('TIME_CONFLICT');
    await tx.lessonSession.update({ where: { id: sessionId }, data: { startsAt, endsAt } });
    for (const { userId } of row.group.enrollments)
      await notify(tx, {
        userId,
        type: 'LESSON',
        params: { ...row.lesson, state: 'MOVED', date: `${formatShortDate(startsAt)}, ${formatTime(startsAt)}` },
        href: '/attendance',
        key: `moved:${sessionId}:${startsAt.getTime()}:${userId}`,
      });
    await audit(tx, {
      actorId: staff.id,
      action: 'MOVE',
      targetType: 'LessonSession',
      targetId: sessionId,
      before: { startsAt: row.startsAt },
      after: { startsAt },
    });
  });
