import { groupScope } from '@voyage/db';
import { dayStart, TITLES } from '@voyage/shared';
import { db } from '@/lib/db';
import type { SessionUser } from '@/lib/session';

const DAY = 86_400_000;
/** Lessons between two moments in the groups this member of staff may see. */
export const listLessons = (user: SessionUser, from: Date, until: Date) =>
  db().lessonSession.findMany({
    where: { group: groupScope(user), startsAt: { gte: from, lt: until } },
    orderBy: [{ startsAt: 'asc' }, { group: { code: 'asc' } }],
    take: 500,
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      lesson: { select: TITLES },
      group: {
        select: { code: true, teacher: { select: { surname: true, name: true } }, _count: { select: { enrollments: { where: { active: true } } } } },
      },
      _count: { select: { attendance: true } },
    },
  });
export type Lesson = Awaited<ReturnType<typeof listLessons>>[number];
export const lessonsToday = (user: SessionUser, now = new Date()) => listLessons(user, dayStart(now), new Date(dayStart(now).getTime() + DAY));
