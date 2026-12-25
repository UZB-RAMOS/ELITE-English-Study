import { getTuition, MAX_PAYMENT, MIN_PAYMENT, quickAmounts } from '@voyage/db';
import { formatLongDate, formatMoney, formatShortDate, formatTime, temporaryPassword, titleOf, TITLES } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AmountField } from '@/components/admin/amount-field';
import { PostForm } from '@/components/admin/post-form';
import { GiveAccess } from '@/components/admin/user-tools';
import { ActionButton } from '@/components/features/action-button';
import { peopleScope } from '@/lib/admin/scope';
import { db } from '@/lib/db';
import type { SessionUser } from '@/lib/session';

const LAST_LESSONS = 8;
/** Everything the front desk is asked about one student: the debt, the timetable, the last payments and a lost password. */
export const findStudent = (staff: SessionUser, id: string) =>
  db().user.findFirst({
    where: { AND: [{ id, role: 'STUDENT' }, peopleScope(staff)] },
    select: {
      id: true,
      login: true,
      surname: true,
      name: true,
      phone: true,
      active: true,
      enrollments: {
        where: { active: true },
        select: {
          group: {
            select: {
              id: true,
              code: true,
              weekdays: true,
              startTime: true,
              course: { select: TITLES },
              teacher: { select: { surname: true, name: true } },
            },
          },
        },
      },
      payments: {
        where: { state: { in: ['PAID', 'REFUNDED'] } },
        orderBy: { paidAt: 'desc' },
        take: 4,
        select: { id: true, amountSom: true, paidAt: true, receiptNo: true, state: true, type: true },
      },
      attendances: { orderBy: { session: { startsAt: 'desc' } }, take: LAST_LESSONS, select: { state: true } },
    },
  });

export async function StudentDesk({ person }: { person: NonNullable<Awaited<ReturnType<typeof findStudent>>> }) {
  const [t, locale] = [await getTranslations(), await getLocale()];
  const [tuition, next] = await Promise.all([
    getTuition(db(), person.id),
    db().lessonSession.findFirst({
      where: { endsAt: { gt: new Date() }, groupId: { in: person.enrollments.map((row) => row.group.id) } },
      orderBy: { startsAt: 'asc' },
      select: { startsAt: true, group: { select: { code: true } } },
    }),
  ]);
  const present = person.attendances.filter((row) => row.state === 'PRESENT').length;
  const amounts = quickAmounts(tuition);
  const fact = (name: string, value: React.ReactNode) => (
    <div>
      <dt className="text-muted text-sm">{name}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
  return (
    <section className="tile space-y-6 md:col-span-6 xl:col-span-8" aria-labelledby="person">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="person" className="text-3xl leading-none font-bold tracking-tight break-words sm:text-4xl">
            {person.surname} {person.name}
          </h2>
          <p className="text-muted pt-2">
            <span className="font-mono">{person.login}</span>
            {person.phone && (
              <>
                {', '}
                <a href={`tel:${person.phone}`} className="text-accent underline">
                  {person.phone}
                </a>
              </>
            )}
          </p>
          {!person.active && <p className="text-danger pt-1 font-semibold">{t('admin.desk.closed')}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/users/${person.id}`} className="btn btn-secondary">
            {t('admin.desk.edit')}
          </Link>
          <Link href={`/admin/students/${person.id}`} className="btn btn-secondary">
            {t('admin.studentCard')}
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-8 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <p className="text-muted text-sm">{t(tuition.credit ? 'payments.credit' : 'admin.debt.due')}</p>
            <p className={`text-3xl leading-tight font-bold ${tuition.due ? 'text-danger' : 'text-success'}`}>
              {tuition.due || tuition.credit ? formatMoney(tuition.due || tuition.credit, locale) : t('admin.desk.settled')}
            </p>
            <p className="text-muted text-sm">
              {t('payments.monthly')}: {formatMoney(tuition.monthly, locale)}
            </p>
          </div>
          <PostForm
            path="/api/admin/payments"
            submit={t('admin.desk.take')}
            success={t('admin.desk.taken')}
            extra={{ login: person.login }}
            className="space-y-3"
          >
            <AmountField key={tuition.due} first={tuition.due || tuition.monthly || undefined} amounts={amounts} min={MIN_PAYMENT} max={MAX_PAYMENT} />
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('admin.desk.method')}</span>
              <select name="note" className="field">
                {(['cash', 'card', 'bank'] as const).map((way) => (
                  <option key={way}>{t(`admin.desk.${way}`)}</option>
                ))}
              </select>
            </label>
          </PostForm>
          {tuition.due > 0 && (
            <ActionButton label={t('admin.debt.remind')} path="/api/admin/debts" body={{ userId: person.id }} done={t('admin.debt.reminded')} />
          )}
        </div>
        <div className="space-y-6">
          <dl className="space-y-3">
            {fact(
              t('admin.field.groupId'),
              person.enrollments.length === 0
                ? t('admin.desk.noGroup')
                : person.enrollments.map(({ group }) => (
                    <span key={group.id} className="block">
                      <Link href={`/admin/groups/${group.id}`} className="text-accent font-semibold underline">
                        {group.code}
                      </Link>
                      {`: ${titleOf(group.course, locale)}. `}
                      {t('admin.schedule', { days: group.weekdays.map((day) => t(`admin.weekday.${day as 0}`)).join(', '), time: group.startTime })}
                      {group.teacher && `. ${group.teacher.surname} ${group.teacher.name}`}
                    </span>
                  )),
            )}
            {next && fact(t('admin.desk.nextLesson'), `${formatLongDate(next.startsAt, locale)}, ${formatTime(next.startsAt)}`)}
            {fact(
              t('admin.stat.attendanceRate'),
              person.attendances.length ? t('admin.desk.present', { present, total: person.attendances.length }) : t('admin.desk.noMarks'),
            )}
          </dl>
          <div>
            <h3 className="font-bold">{t('admin.desk.lastPayments')}</h3>
            {person.payments.length === 0 && <p className="text-muted">{t('admin.debt.never')}</p>}
            <ul className="divide-border divide-y">
              {person.payments.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-3 py-1.5">
                  <span>
                    <span className="block font-semibold tabular-nums">{formatMoney(row.amountSom, locale)}</span>
                    <span className="text-muted block text-sm">
                      {row.paidAt && formatShortDate(row.paidAt)}
                      {row.state === 'REFUNDED' && `, ${t('payments.state.REFUNDED')}`}
                      {row.type === 'PREMIUM' && `, ${t('payments.type.PREMIUM')}`}
                    </span>
                  </span>
                  <a href={`/api/payments/${row.id}/receipt`} download className="text-accent inline-flex min-h-11 items-center text-sm font-medium underline">
                    {t('admin.desk.receipt', { number: row.receiptNo ?? '' })}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <details className="border-border border-t pt-2">
            <summary className="min-h-11 cursor-pointer content-center font-bold">{t('admin.reset')}</summary>
            <GiveAccess userId={person.id} login={person.login} password={temporaryPassword()} />
          </details>
        </div>
      </div>
    </section>
  );
}
