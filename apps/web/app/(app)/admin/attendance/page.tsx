import { groupScope } from '@voyage/db';
import { dayKey, formatLongDate, formatTime, titleOf, TITLES } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminPage } from '@/components/admin/shell';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { requireUser, STAFF } from '@/lib/session';

type Props = PageProps<'/admin/attendance'>;
export default async function AttendanceSessions({ searchParams }: Props) {
  const [user, query, t, locale] = [await requireUser(...STAFF), await searchParams, await getTranslations('admin'), await getLocale()];
  const today = dayKey(new Date());
  const day = typeof query.day === 'string' && /^20\d\d-\d\d-\d\d$/.test(query.day) && !Number.isNaN(Date.parse(query.day)) ? query.day : null;
  const until = new Date(Date.parse(`${day ?? today}T00:00:00+05:00`) + 86_400_000);
  const sessions = await db().lessonSession.findMany({
    where: { group: groupScope(user), startsAt: { lt: until, ...(day && { gte: new Date(until.getTime() - 86_400_000) }) } },
    orderBy: { startsAt: 'desc' },
    take: 60,
    select: {
      id: true,
      startsAt: true,
      lesson: { select: TITLES },
      group: { select: { code: true, _count: { select: { enrollments: { where: { active: true } } } } } },
      _count: { select: { attendance: true } },
    },
  });
  return (
    <AdminPage title={t('screen.attendance')}>
      <form action="/admin/attendance" className="flex items-end gap-2">
        <label className="grid gap-1 text-sm font-medium">
          <span className="block">{t('day')}</span>
          <input type="date" name="day" defaultValue={day ?? ''} max={today} className="field" />
        </label>
        <button type="submit" className="btn btn-secondary">
          {t('find')}
        </button>
      </form>
      {sessions.length === 0 ? (
        <Empty text={t('empty')} />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {sessions.map((session) => (
            <li key={session.id}>
              <Link href={`/admin/attendance/${session.id}`} className="card hover:border-border-strong flex flex-wrap items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {session.group.code}: {titleOf(session.lesson, locale)}
                  </span>
                  <span className="text-muted block text-sm">
                    {formatLongDate(session.startsAt, locale)}, {formatTime(session.startsAt)}
                  </span>
                </span>
                <span className={`tabular-nums ${session._count.attendance < session.group._count.enrollments ? 'text-warning' : 'text-success'}`}>
                  {t('marked', { done: session._count.attendance, total: session.group._count.enrollments })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
