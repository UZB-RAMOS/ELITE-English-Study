import { getCourseProgress } from '@voyage/db';
import { dayKey, DESCRIPTIONS, economyConfig, TITLES, UZ_WEEKDAYS_SHORT, weekdayIndex, type Locale } from '@voyage/shared';
import { cache } from 'react';
import { db } from './db';

export const COURSE = { id: true, slug: true, track: true, level: true, cover: true, ...TITLES, ...DESCRIPTIONS } as const;
/** Courses of one student, the one with the next scheduled class first. Cached per request. */
export const getStudentCourses = cache(async (userId: string) => {
  const enrollments = await db().enrollment.findMany({
    where: { userId, active: true },
    select: {
      group: {
        select: {
          id: true,
          code: true,
          weekdays: true,
          startTime: true,
          branch: { select: { name: true } },
          teacher: { select: { name: true, surname: true } },
          course: { select: COURSE },
          sessions: {
            where: { endsAt: { gte: new Date() } },
            orderBy: { startsAt: 'asc' },
            take: 4,
            select: {
              id: true,
              startsAt: true,
              endsAt: true,
              lesson: { select: { id: true, ...TITLES } },
              attendance: { where: { userId }, select: { state: true } },
            },
          },
        },
      },
    },
  });
  const courses = await Promise.all(
    enrollments.map(async ({ group }) => ({ group, course: group.course, progress: await getCourseProgress(db(), userId, group.course.id, economyConfig) })),
  );
  const next = (item: (typeof courses)[number]) => item.group.sessions[0]?.startsAt.getTime() ?? Infinity;
  return courses.sort((a, b) => next(a) - next(b));
});
export type StudentCourse = Awaited<ReturnType<typeof getStudentCourses>>[number];

/** The latest finished class from the last two weeks that the student attended and has not rated. */
export const getPendingSurvey = (userId: string) =>
  db().lessonSession.findFirst({
    where: {
      endsAt: { lte: new Date(), gte: new Date(Date.now() - 14 * 86_400_000) },
      attendance: { some: { userId, state: 'PRESENT' } },
      surveys: { none: { userId } },
    },
    orderBy: { startsAt: 'desc' },
    select: { id: true, lesson: { select: TITLES }, group: { select: { code: true } } },
  });

/** Monday first, in the reader's language. */
export const weekdayNames = (locale: Locale): string[] => {
  if (locale === 'uz') return [...UZ_WEEKDAYS_SHORT];
  const format = new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', { weekday: 'short', timeZone: 'UTC' });
  return UZ_WEEKDAYS_SHORT.map((_, index) => format.format(new Date(Date.UTC(2026, 11, 14 + index))));
};
export const scheduleText = (group: { weekdays: number[]; startTime: string }, locale: Locale): string => {
  const names = weekdayNames(locale);
  return `${group.weekdays.map((day) => names[day]).join(', ')} ${group.startTime}`;
};

/** One finished lesson per scheduled class day, counted from Monday. */
export const getWeeklyGoal = async (userId: string, { group, course }: StudentCourse) => {
  const now = new Date();
  const monday = new Date(Date.parse(`${dayKey(now)}T00:00:00+05:00`) - weekdayIndex(now) * 86_400_000);
  const done = await db().lessonCompletion.count({ where: { userId, createdAt: { gte: monday }, lesson: { module: { courseId: course.id } } } });
  return { done, target: group.weekdays.length };
};
