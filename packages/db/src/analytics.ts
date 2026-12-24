import { dayKey } from '@voyage/shared';
import type { Db } from './client';

export interface AnalyticsDay {
  day: string;
  active: number;
  earned: number;
  spent: number;
}
const DAY = 86_400_000;
/** Numbers for the staff panel. A student is active on a day when they earned, spent, typed, played or answered something. */
export const getAnalytics = async (db: Db, branchId: string | null, days = 14, now = new Date()) => {
  const since = new Date(Date.parse(`${dayKey(now)}T00:00:00+05:00`) - (days - 1) * DAY);
  const active = (from: Date, to: Date) => db.$queryRaw<{ userId: string; day: string }[]>`
    SELECT DISTINCT a."userId", to_char(a."at" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') AS "day" FROM (
      SELECT "userId", "createdAt" AS "at" FROM "LedgerEntry" WHERE "reason" NOT IN ('TEACHER', 'ADJUSTMENT', 'ATTENDANCE')
      UNION ALL SELECT "userId", "createdAt" FROM "QuizAttempt"
      UNION ALL SELECT "userId", "createdAt" FROM "TypingResult"
      UNION ALL SELECT "userId", "createdAt" FROM "GameSession"
      UNION ALL SELECT "userId", "createdAt" FROM "ReviewSession"
      UNION ALL SELECT "userId", "createdAt" FROM "ListeningAttempt"
      UNION ALL SELECT "userId", "createdAt" FROM "Recording"
      UNION ALL SELECT "userId", "createdAt" FROM "Writing"
    ) a JOIN "User" u ON u."id" = a."userId" AND u."role" = 'STUDENT' AND (${branchId}::text IS NULL OR u."branchId" = ${branchId})
    WHERE a."at" >= ${from} AND a."at" < ${to}`;
  const student = { role: 'STUDENT' as const, ...(branchId && { branchId }) };
  const [visits, coins, reasons, attendance, homework, students] = await Promise.all([
    active(since, new Date(now.getTime() + DAY)),
    db.$queryRaw<{ day: string; earned: number; spent: number }[]>`
      SELECT to_char(l."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') AS "day",
             coalesce(sum(l."amount") FILTER (WHERE l."amount" > 0), 0)::int AS "earned", coalesce(-sum(l."amount") FILTER (WHERE l."amount" < 0), 0)::int AS "spent"
      FROM "LedgerEntry" l JOIN "User" u ON u."id" = l."userId" AND (${branchId}::text IS NULL OR u."branchId" = ${branchId})
      WHERE l."currency" = 'COIN' AND l."createdAt" >= ${since} GROUP BY 1`,
    db.ledgerEntry.groupBy({
      by: ['reason'],
      where: { currency: 'COIN', createdAt: { gte: since }, user: student },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    db.attendance.groupBy({ by: ['state'], where: { session: { startsAt: { gte: since } }, user: student }, _count: { _all: true } }),
    db.homeworkSubmission.groupBy({ by: ['state'], where: { createdAt: { gte: since }, user: student }, _count: { _all: true } }),
    db.user.count({ where: { ...student, active: true } }),
  ]);
  const byDay = new Map(coins.map((row) => [row.day, row]));
  const series: AnalyticsDay[] = Array.from({ length: days }, (_, index) => {
    const day = dayKey(new Date(since.getTime() + index * DAY + DAY / 2));
    return { day, active: visits.filter((visit) => visit.day === day).length, earned: byDay.get(day)?.earned ?? 0, spent: byDay.get(day)?.spent ?? 0 };
  });
  const border = dayKey(new Date(now.getTime() - 6 * DAY));
  const week = (late: boolean) => new Set(visits.filter((visit) => visit.day >= border === late).map((visit) => visit.userId));
  const [before, recent] = [week(false), week(true)];
  const marked = attendance.reduce((sum, row) => sum + row._count._all, 0);
  return {
    students,
    series,
    activeWeek: recent.size,
    /** Share of students active in the earlier week who came back in the last seven days. */
    retention: before.size ? Math.round(([...before].filter((id) => recent.has(id)).length / before.size) * 100) : null,
    attendance: marked ? Math.round(((attendance.find((row) => row.state === 'PRESENT')?._count._all ?? 0) / marked) * 100) : null,
    homework: homework.reduce((sum, row) => sum + row._count._all, 0),
    homeworkWaiting: homework.find((row) => row.state === 'SUBMITTED')?._count._all ?? 0,
    reasons: reasons
      .map((row) => ({ reason: row.reason, amount: row._sum.amount ?? 0, count: row._count._all }))
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)),
  };
};
