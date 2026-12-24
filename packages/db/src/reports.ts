import { dayKey, TITLES } from '@voyage/shared';
import { groupScope, isStaff, type Staff } from './access';
import type { Db, Tx } from './client';
import { DomainError } from './errors';

const DAY = 86_400_000;
export interface StudentLine {
  id: string;
  surname: string;
  name: string;
  cefr: string | null;
  lessons: number;
  average: number | null;
  words: number;
  dueWords: number;
  missed: number;
  waiting: number;
  attendance: number | null;
  streak: number;
}
/** Progress, vocabulary, homework and attendance of one group, one line per student. */
export const getClassReport = async (db: Db, staff: Staff, groupId: string, now = new Date()) => {
  const group = isStaff(staff.role)
    ? await db.group.findFirst({ where: { id: groupId, ...groupScope(staff) }, select: { id: true, code: true, courseId: true, course: { select: TITLES } } })
    : null;
  if (!group) throw new DomainError('NOT_ALLOWED');
  const day = dayKey(now);
  const lines = await db.$queryRaw<StudentLine[]>`
    SELECT u."id", u."surname", u."name", u."cefr"::text AS "cefr",
      (SELECT count(*) FROM "LessonCompletion" c JOIN "Lesson" l ON l."id" = c."lessonId" JOIN "Module" m ON m."id" = l."moduleId"
        WHERE c."userId" = u."id" AND m."courseId" = ${group.courseId} AND c."percent" >= 60)::int AS "lessons",
      (SELECT round(avg(c."percent")) FROM "LessonCompletion" c WHERE c."userId" = u."id")::int AS "average",
      (SELECT count(*) FROM "WordReview" r WHERE r."userId" = u."id" AND r."learnedAt" IS NOT NULL)::int AS "words",
      (SELECT count(*) FROM "WordReview" r WHERE r."userId" = u."id" AND r."dueDay" <= ${day})::int AS "dueWords",
      (SELECT count(*) FROM "Assignment" a JOIN "Lesson" l ON l."id" = a."lessonId" JOIN "Module" m ON m."id" = l."moduleId"
        WHERE m."courseId" = ${group.courseId} AND a."dueAt" < ${now}
          AND NOT EXISTS (SELECT 1 FROM "HomeworkSubmission" h WHERE h."assignmentId" = a."id" AND h."userId" = u."id"))::int AS "missed",
      (SELECT count(*) FROM "HomeworkSubmission" h WHERE h."userId" = u."id" AND h."state" = 'SUBMITTED')::int AS "waiting",
      (SELECT round(100.0 * count(*) FILTER (WHERE a."state" = 'PRESENT') / nullif(count(*), 0)) FROM "Attendance" a JOIN "LessonSession" s ON s."id" = a."sessionId"
        WHERE a."userId" = u."id" AND s."groupId" = ${groupId})::int AS "attendance",
      COALESCE((SELECT s."count" FROM "StreakState" s WHERE s."userId" = u."id"), 0)::int AS "streak"
    FROM "Enrollment" e JOIN "User" u ON u."id" = e."userId" AND u."active"
    WHERE e."groupId" = ${groupId} AND e."active" ORDER BY u."nameKey"`;
  return { group, lines };
};

/** Seven days of one student in numbers. Used by the profile, by the staff card and by the parent page. */
export const getWeekReport = async (db: Db | Tx, userId: string, now = new Date()) => {
  const since = new Date(Date.parse(`${dayKey(now)}T00:00:00+05:00`) - 6 * DAY);
  const recent = { userId, createdAt: { gte: since } };
  const [attendance, lessons, words, practice, coins, xp, streak, homework, days] = await Promise.all([
    db.attendance.groupBy({ by: ['state'], where: { userId, session: { startsAt: { gte: since, lte: now } } }, _count: { _all: true } }),
    db.lessonCompletion.count({ where: { userId, updatedAt: { gte: since }, percent: { gte: 60 } } }),
    db.wordReview.count({ where: { userId, learnedAt: { gte: since } } }),
    Promise.all([
      db.practiceAttempt.groupBy({ by: ['taskId'], where: { ...recent, percent: { gte: 60 } } }),
      db.recording.count({ where: recent }),
      db.writing.count({ where: recent }),
    ]),
    db.ledgerEntry.aggregate({ where: { ...recent, currency: 'COIN', amount: { gt: 0 } }, _sum: { amount: true } }),
    db.ledgerEntry.aggregate({ where: { ...recent, currency: 'XP' }, _sum: { amount: true } }),
    db.streakState.findUnique({ where: { userId } }),
    db.homeworkSubmission.findMany({
      where: { userId, submittedAt: { gte: since } },
      orderBy: { submittedAt: 'desc' },
      take: 10,
      select: { state: true, grade: true, comment: true, assignment: { select: TITLES } },
    }),
    db.dailyTrioProgress.findMany({ where: { userId, day: { gte: dayKey(since) } }, distinct: ['day'], select: { day: true } }),
  ]);
  const marked = (state: string) => attendance.find((row) => row.state === state)?._count._all ?? 0;
  return {
    since,
    present: marked('PRESENT'),
    absent: marked('ABSENT'),
    excused: marked('EXCUSED'),
    lessons,
    words,
    quizzes: practice[0].length,
    speaking: practice[1],
    writing: practice[2],
    coins: coins._sum.amount ?? 0,
    xp: xp._sum.amount ?? 0,
    streak: streak?.count ?? 0,
    activeDays: days.length,
    homework,
  };
};
/** A parent sees only the children linked by the staff. */
export const getChildren = (db: Db, parentId: string) =>
  db.parentLink.findMany({
    where: { parentId, child: { active: true } },
    orderBy: { createdAt: 'asc' },
    select: { child: { select: { id: true, name: true, surname: true, cefr: true } } },
  });
export const getChildReport = async (db: Db, parentId: string, childId: string, now = new Date()) => {
  if (!(await db.parentLink.count({ where: { parentId, childId } }))) throw new DomainError('NOT_ALLOWED');
  return getWeekReport(db, childId, now);
};
