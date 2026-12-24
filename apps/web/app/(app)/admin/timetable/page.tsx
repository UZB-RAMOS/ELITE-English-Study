import { dayKey, dayStart, formatShortDate, formatTime, titleOf, weekdayIndex } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { MoveLesson } from '@/components/admin/move-lesson';
import { AdminPage } from '@/components/admin/shell';
import { Empty } from '@/components/ui/empty';
import { listLessons } from '@/lib/admin/lessons';
import { requireUser, STAFF } from '@/lib/session';

const DAY = 86_400_000;
/** Monday of the week that holds this day. */
const mondayOf = (date: Date) => new Date(dayStart(date).getTime() - weekdayIndex(date) * DAY);
const readDay = (value: unknown): Date | null => {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00+05:00`);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** One week: seven columns on a wide screen, days under each other on a phone. */
export default async function TimetablePage({ searchParams }: PageProps<'/admin/timetable'>) {
  const [user, query, t, locale] = [await requireUser(...STAFF), await searchParams, await getTranslations('admin'), await getLocale()];
  const now = new Date();
  const monday = mondayOf(readDay(query.week) ?? now);
  const at = (days: number) => new Date(monday.getTime() + days * DAY);
  const lessons = await listLessons(user, monday, at(7));
  const today = dayKey(now);
  const days = Array.from({ length: 7 }, (_, index) => {
    const key = dayKey(at(index));
    return { key, date: at(index), index, lessons: lessons.filter((lesson) => dayKey(lesson.startsAt) === key) };
  });
  const link = (days: number, label: string) => (
    <Link href={`/admin/timetable?week=${dayKey(at(days))}`} className="btn btn-secondary">
      {label}
    </Link>
  );
  return (
    <AdminPage title={t('screen.timetable')}>
      <nav aria-label={t('screen.timetable')} className="flex flex-wrap items-center gap-2">
        {link(-7, t('timetable.previous'))}
        {mondayOf(now).getTime() !== monday.getTime() && (
          <Link href="/admin/timetable" className="btn btn-primary">
            {t('timetable.now')}
          </Link>
        )}
        {link(7, t('timetable.next'))}
        <p className="font-semibold tabular-nums max-sm:w-full sm:ml-auto">{`${formatShortDate(monday)}–${formatShortDate(at(6))}`}</p>
      </nav>
      {lessons.length === 0 && <Empty text={t('timetable.none')} />}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 md:grid-cols-2 xl:grid-cols-7 xl:gap-2">
        {days.map((day) => (
          <section
            key={day.key}
            aria-labelledby={`day-${day.index}`}
            className={`space-y-2 ${day.lessons.length || day.key === today ? '' : 'max-xl:hidden'} ${lessons.length ? '' : 'hidden'}`}
          >
            <h2
              id={`day-${day.index}`}
              aria-current={day.key === today ? 'date' : undefined}
              className="aria-[current=date]:bg-sun aria-[current=date]:text-sun-contrast rounded-control bg-surface-2 flex items-baseline justify-between gap-2 px-3 py-2 font-semibold xl:block"
            >
              <span className="block first-letter:uppercase">{t(`weekday.${day.index as 0}`)}</span>
              <span className="block text-sm font-normal tabular-nums">{formatShortDate(day.date).slice(0, 5)}</span>
            </h2>
            {day.lessons.length === 0 && <p className="text-muted px-3 text-sm">{t('timetable.noneDay')}</p>}
            <ul className="space-y-2">
              {day.lessons.map((lesson) => (
                <li key={lesson.id} className="card p-3!">
                  <p className="text-lg leading-tight font-bold tabular-nums">
                    {formatTime(lesson.startsAt)}
                    <span className="text-muted text-sm font-normal">{`–${formatTime(lesson.endsAt)}`}</span>
                  </p>
                  <Link href={`/admin/attendance/${lesson.id}`} className="text-accent inline-flex min-h-11 items-center font-semibold underline">
                    {lesson.group.code}
                  </Link>
                  <p className="text-sm break-words">{titleOf(lesson.lesson, locale)}</p>
                  <p className="text-muted pt-1 text-sm break-words">
                    {lesson.group.teacher ? `${lesson.group.teacher.surname} ${lesson.group.teacher.name}` : t('timetable.noTeacher')}
                  </p>
                  {lesson._count.attendance > 0 ? (
                    <p className="pt-1 text-sm">{t('marked', { done: lesson._count.attendance, total: lesson.group._count.enrollments })}</p>
                  ) : (
                    user.role !== 'TEACHER' && (
                      <MoveLesson
                        id={lesson.id}
                        group={lesson.group.code}
                        day={lesson.startsAt < now ? today : day.key}
                        time={formatTime(lesson.startsAt)}
                        today={today}
                      />
                    )
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </AdminPage>
  );
}
