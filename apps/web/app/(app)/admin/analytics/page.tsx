import { getAnalytics, getGroupAttendance, getIncome } from '@voyage/db';
import { formatMoney, formatMonth, formatNumber } from '@voyage/shared';
import { getLocale, getTranslations } from 'next-intl/server';
import { ColumnChart } from '@/components/admin/column-chart';
import { AdminPage, TableCard } from '@/components/admin/shell';
import { Meters, TileHead } from '@/components/admin/tiles';
import { dayColumns, monthColumns } from '@/lib/admin/chart';
import { db } from '@/lib/db';
import { ADMINS, requireUser } from '@/lib/session';

const DAY = 86_400_000;
export default async function AnalyticsPage() {
  const [user, t, locale] = [await requireUser(...ADMINS), await getTranslations(), await getLocale()];
  const now = new Date();
  const [stats, income, groups] = await Promise.all([
    getAnalytics(db(), user.role === 'SUPER_ADMIN' ? null : user.branchId),
    getIncome(db(), user, 12),
    getGroupAttendance(db(), user, new Date(now.getTime() - 14 * DAY)),
  ]);
  const percent = (value: number | null) => (value === null ? '—' : `${value}%`);
  const tiles = [
    ['students', stats.students],
    ['activeWeek', stats.activeWeek],
    ['retention', percent(stats.retention)],
    ['attendanceRate', percent(stats.attendance)],
    ['homework', stats.homework],
    ['homeworkWaiting', stats.homeworkWaiting],
  ] as const;
  const sources = Math.max(1, ...stats.reasons.map((row) => Math.abs(row.amount)));
  return (
    <AdminPage title={t('admin.screen.analytics')}>
      <p className="text-muted">{t('admin.period')}</p>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map(([key, value]) => (
          <div key={key} className="card flex flex-col justify-between">
            <dt className="text-muted text-sm">{t(`admin.stat.${key}`)}</dt>
            <dd className="pt-2 text-4xl leading-none font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="bento md:grid-cols-2">
        <section className="tile space-y-6 md:col-span-2">
          <TileHead title={t('admin.panel.incomeChart')} link={{ href: '/admin/payments', label: t('admin.screen.payments') }} />
          <ColumnChart label={t('admin.panel.incomeChart')} height="h-48" {...monthColumns(income.months, locale)} />
          <details>
            <summary className="min-h-11 cursor-pointer content-center font-medium">{t('admin.chart.table')}</summary>
            <dl className="grid gap-x-10 sm:grid-cols-2">
              {income.months.map((row) => (
                <div key={row.month} className="border-border flex justify-between gap-3 border-b py-2">
                  <dt>{formatMonth(row.month, locale)}</dt>
                  <dd className="font-semibold tabular-nums">{formatMoney(row.som, locale)}</dd>
                </div>
              ))}
            </dl>
          </details>
        </section>
        <section className="tile space-y-6">
          <TileHead title={t('admin.panel.active')} text={t('admin.panel.activeText')} />
          <ColumnChart label={t('admin.panel.active')} {...dayColumns(stats.series, 'active')} />
        </section>
        <section className="tile space-y-3">
          <TileHead title={t('admin.panel.groups')} text={t('admin.panel.groupsText')} />
          <Meters
            rows={groups.map((group) => ({
              id: group.id,
              label: group.code,
              detail: t('admin.groupSize', { count: group.students }),
              percent: group.percent,
              href: `/admin/groups/${group.id}`,
            }))}
          />
        </section>
        {(['earned', 'spent'] as const).map((key) => (
          <section key={key} className="tile space-y-6">
            <TileHead title={t(`admin.stat.${key}`)} />
            <ColumnChart label={t(`admin.stat.${key}`)} {...dayColumns(stats.series, key)} />
          </section>
        ))}
        <section className="tile space-y-3 md:col-span-2">
          <TileHead title={t('admin.bySource')} />
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-10 lg:grid-cols-2">
            {stats.reasons.map((row) => (
              <li key={row.reason} className="py-2">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    <span className="font-semibold">{t(`wallet.reason.${row.reason}`)}</span>{' '}
                    <span className="text-muted text-sm">
                      {t('admin.times')}: {formatNumber(row.count)}
                    </span>
                  </span>
                  <span className="font-bold whitespace-nowrap tabular-nums">
                    {row.amount > 0 && '+'}
                    {formatNumber(row.amount)}
                  </span>
                </span>
                <span aria-hidden="true" className="bg-surface-2 mt-1.5 block h-2 overflow-hidden rounded-full">
                  <span
                    className={`block h-full rounded-full ${row.amount < 0 ? 'bg-danger' : 'bg-accent'}`}
                    style={{ width: `${(Math.abs(row.amount) / sources) * 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer content-center font-medium">
          {t('admin.byDay')}: {t('admin.chart.table')}
        </summary>
        <TableCard label={t('admin.byDay')} head={[t('admin.day'), t('admin.stat.active'), t('admin.stat.earned'), t('admin.stat.spent')]}>
          {stats.series.map((row) => (
            <tr key={row.day} className="tabular-nums">
              <td className="px-4 py-2">{row.day}</td>
              <td className="px-4 py-2">{row.active}</td>
              <td className="px-4 py-2">{formatNumber(row.earned)}</td>
              <td className="px-4 py-2">{formatNumber(row.spent)}</td>
            </tr>
          ))}
        </TableCard>
      </details>
    </AdminPage>
  );
}
