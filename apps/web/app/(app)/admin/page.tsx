import { getAnalytics, getDebtors, getGroupAttendance, getIncome, studentScope } from '@voyage/db';
import { formatLongDate, formatMoney, formatShortDate, formatTime } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ColumnChart } from '@/components/admin/column-chart';
import { DebtorList, LessonList, Meters, TileHead } from '@/components/admin/tiles';
import { from } from '@/components/motion/enter';
import { dayColumns, monthColumns } from '@/lib/admin/chart';
import { auditText } from '@/lib/admin/audit-text';
import { lessonsToday } from '@/lib/admin/lessons';
import { getWaiting, type Screen } from '@/lib/admin/menu';
import { db } from '@/lib/db';
import { requireUser, STAFF } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('admin'))('title') });
const DAY = 86_400_000;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** The first window of the staff. The head administrator sees the whole school, a branch administrator the branch, a teacher the own groups. */
export default async function AdminHome() {
  const [user, t, locale] = [await requireUser(...STAFF), await getTranslations('admin'), await getLocale()];
  const [wide, boss] = [user.role !== 'TEACHER', user.role === 'SUPER_ADMIN'];
  const now = new Date();
  const [waiting, lessons, groups, stats, income, debtors, newest, actions] = await Promise.all([
    getWaiting(),
    lessonsToday(user, now),
    getGroupAttendance(db(), user, new Date(now.getTime() - 14 * DAY)),
    wide ? getAnalytics(db(), boss ? null : user.branchId) : null,
    wide ? getIncome(db(), user) : null,
    wide ? getDebtors(db(), user) : [],
    wide
      ? db().user.findMany({
          where: { ...studentScope(user), role: 'STUDENT', active: true },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: boss ? 5 : 6,
          select: {
            id: true,
            surname: true,
            name: true,
            createdAt: true,
            enrollments: { where: { active: true }, select: { group: { select: { code: true } } } },
          },
        })
      : [],
    boss ? db().auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, actorId: true, action: true, createdAt: true } }) : [],
  ]);
  const actors = new Map(
    (await db().user.findMany({ where: { id: { in: actions.map((row) => row.actorId) } }, select: { id: true, surname: true, name: true } })).map((row) => [
      row.id,
      `${row.surname} ${row.name}`,
    ]),
  );
  const jobs = (Object.entries(waiting) as [Screen, number][]).filter(([, count]) => count > 0);
  const percent = (value: number | null) => (value === null ? '—' : `${value}%`);
  const quick: [href: string, label: string][] = wide
    ? [
        ['/admin/users?new=1', t('newAccount')],
        ['/admin/debts', t('desk.take')],
        ['/admin/broadcast', t('broadcastSend')],
      ]
    : [
        ['/admin/attendance', t('screen.attendance')],
        ['/admin/homework', t('screen.homework')],
      ];
  return (
    <div data-cue-load="" className="bento md:grid-cols-6 xl:grid-cols-12">
      <section className="enter tile poster-gold flex flex-col justify-between gap-8 md:col-span-6 xl:col-span-7" style={from('left')}>
        <div>
          <h1 className="display-2">{t('title')}</h1>
          <p className="max-w-prose pt-3 text-lg font-medium">
            {t(`option.${user.role}`)}
            {', '}
            {formatLongDate(now, locale)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {quick.map(([href, label], index) => (
            <Link key={href} href={href} className={`btn max-sm:w-full ${index ? 'btn-secondary' : 'btn-poster'}`}>
              {label}
            </Link>
          ))}
        </div>
      </section>
      <section className="enter tile space-y-3 md:col-span-6 xl:col-span-5" style={from('right')}>
        <TileHead title={t('panel.waiting')} />
        {jobs.length === 0 ? (
          <p className="text-muted">{t('panel.waitingNone')}</p>
        ) : (
          <ul>
            {jobs.map(([key, count]) => (
              <li key={key}>
                <Link
                  href={`/admin/${key}`}
                  className="hover:bg-surface-2 rounded-control -mx-2 flex min-h-12 items-center justify-between gap-3 px-2 font-medium"
                >
                  {t(`screen.${key}`)}
                  <span className="text-2xl font-bold tabular-nums">{count}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {income && (
        <section className="enter tile poster-umber flex flex-col justify-between gap-6 md:col-span-3 xl:col-span-5" style={from('left', 1)}>
          <TileHead title={t('panel.income')} link={{ href: '/admin/payments', label: t('panel.all') }} />
          <div>
            <p className="text-4xl leading-none font-bold tracking-tight sm:text-5xl md:max-lg:text-4xl">{formatMoney(income.months.at(-1)!.som, locale)}</p>
            <p className="pt-2">{t('panel.today', { sum: formatMoney(income.today, locale) })}</p>
          </div>
          <ColumnChart label={t('panel.incomeChart')} height="h-28" {...monthColumns(income.months, locale)} />
        </section>
      )}
      {stats && (
        <section className="enter tile flex flex-col justify-between gap-6 md:col-span-3 xl:col-span-7" style={from('right', 1)}>
          <TileHead title={t('panel.active')} text={t('panel.activeText')} link={{ href: '/admin/analytics', label: t('screen.analytics') }} />
          <ColumnChart label={t('panel.active')} height="h-28" {...dayColumns(stats.series, 'active')} />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4">
            {(
              [
                ['students', stats.students],
                ['activeWeek', stats.activeWeek],
                ['attendanceRate', percent(stats.attendance)],
                ['retention', percent(stats.retention)],
              ] as const
            ).map(([key, value]) => (
              <div key={key} className="flex flex-col-reverse justify-end">
                <dt className="text-muted text-sm leading-tight">{t(`stat.${key}`)}</dt>
                <dd className="pb-1 text-2xl leading-none font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className={`enter tile space-y-3 md:col-span-3 ${wide ? 'xl:col-span-4' : 'xl:col-span-6'}`} style={from('left', 2)}>
        <TileHead title={t('today')} link={{ href: '/admin/timetable', label: t('screen.timetable') }} />
        <LessonList lessons={lessons} teacher={wide} />
      </section>
      {wide && (
        <section className="enter tile space-y-3 md:col-span-3 xl:col-span-4" style={from('bottom', 2)}>
          <TileHead title={t('panel.debt')} link={{ href: '/admin/debts', label: t('panel.all') }} />
          <p>
            <span className="block text-2xl leading-tight font-bold">{formatMoney(sum(debtors.map((row) => row.due)), locale)}</span>
            <span className="text-muted text-sm">{t('panel.debtors', { count: debtors.length })}</span>
          </p>
          <DebtorList debtors={debtors.slice(0, 4)} />
        </section>
      )}
      <section className={`enter tile space-y-3 md:col-span-3 ${wide ? 'xl:col-span-4' : 'xl:col-span-6'}`} style={from('right', 2)}>
        <TileHead title={t('panel.groups')} text={t('panel.groupsText')} link={{ href: '/admin/groups', label: t('panel.all') }} />
        <Meters
          rows={groups.slice(0, 8).map((group) => ({
            id: group.id,
            label: group.code,
            detail: t('groupSize', { count: group.students }),
            percent: group.percent,
            href: `/admin/groups/${group.id}`,
          }))}
        />
      </section>
      {wide && (
        <section className={`enter tile space-y-3 ${boss ? 'md:col-span-3 xl:col-span-5' : 'md:col-span-3 xl:col-span-12'}`} style={from('left', 3)}>
          <TileHead title={t('panel.newest')} link={{ href: '/admin/users?role=STUDENT', label: t('panel.all') }} />
          {newest.length === 0 && <p className="text-muted">{t('panel.noStudents')}</p>}
          <ul className={boss ? '' : 'xl:grid xl:grid-cols-3 xl:gap-x-10'}>
            {newest.map((person) => (
              <li key={person.id}>
                <Link
                  href={`/admin/desk?student=${person.id}`}
                  className="hover:bg-surface-2 rounded-control -mx-2 flex min-h-12 items-center justify-between gap-3 px-2 py-1.5"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {person.surname} {person.name}
                    </span>
                    <span className="text-muted block text-sm">{person.enrollments.map((row) => row.group.code).join(', ') || t('desk.noGroup')}</span>
                  </span>
                  <span className="text-muted text-sm whitespace-nowrap tabular-nums">{formatShortDate(person.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {boss && (
        <section className="enter tile space-y-3 md:col-span-6 xl:col-span-7" style={from('right', 3)}>
          <TileHead title={t('panel.actions')} link={{ href: '/admin/audit', label: t('panel.all') }} />
          {actions.length === 0 && <p className="text-muted">{t('panel.noActions')}</p>}
          <ul className="divide-border divide-y">
            {actions.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block font-semibold">{auditText(t, row.action)}</span>
                  <span className="text-muted block truncate text-sm">{actors.get(row.actorId) ?? t('panel.system')}</span>
                </span>
                <span className="text-muted text-sm whitespace-nowrap tabular-nums">
                  {formatShortDate(row.createdAt)} {formatTime(row.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
