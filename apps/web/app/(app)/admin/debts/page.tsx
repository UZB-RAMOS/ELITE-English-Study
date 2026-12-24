import { getDebtors } from '@voyage/db';
import { formatMoney, formatShortDate } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminPage, Pager, TableCard } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { PAGE_SIZE } from '@/lib/admin/store';
import { db } from '@/lib/db';
import { ADMINS, requireUser } from '@/lib/session';

/** Everybody whose started months are not paid yet, the largest sum first. */
export default async function DebtsPage({ searchParams }: PageProps<'/admin/debts'>) {
  const [user, query, t, locale] = [await requireUser(...ADMINS), await searchParams, await getTranslations('admin'), await getLocale()];
  const debtors = await getDebtors(db(), user);
  const page = Math.max(0, Math.min(10_000, Math.floor(Number(query.page)) || 0));
  const total = debtors.reduce((sum, row) => sum + row.due, 0);
  return (
    <AdminPage
      title={t('screen.debts')}
      actions={
        debtors.length > 0 && (
          <>
            <ActionButton
              label={t('debt.remindAll')}
              path="/api/admin/debts"
              body={{ userId: null }}
              className="btn btn-primary"
              confirm={{ title: t('debt.remindAll'), text: t('debt.remindAllText', { count: debtors.length }) }}
              done={t('debt.reminded')}
            />
            <a href="/api/admin/debts" download className="btn btn-secondary">
              CSV
            </a>
          </>
        )
      }
    >
      <section className="tile poster-umber flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <div>
          <h2 className="font-semibold">{t('panel.debt')}</h2>
          <p className="pt-2 text-4xl leading-none font-bold tracking-tight sm:text-5xl">{formatMoney(total, locale)}</p>
          <p className="pt-2">{t('panel.debtors', { count: debtors.length })}</p>
        </div>
        <p className="max-w-prose text-sm">{t('debt.rule')}</p>
      </section>
      {debtors.length === 0 ? (
        <p className="card text-success font-medium">{t('debt.none')}</p>
      ) : (
        <TableCard
          stack
          label={t('screen.debts')}
          head={[
            t('student'),
            t('field.groupId'),
            t('debt.due'),
            <span key="do" className="sr-only">
              {t('decision')}
            </span>,
          ]}
        >
          {debtors.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((row) => (
            <tr key={row.id}>
              <td className="px-4 py-3">
                <span className="font-semibold">
                  {row.surname} {row.name}
                </span>
                <span className="text-muted block text-sm font-normal">
                  <span className="font-mono">{row.login}</span>
                  {row.phone && (
                    <>
                      {', '}
                      <a href={`tel:${row.phone}`} className="text-accent inline-flex min-h-6 items-center underline">
                        {row.phone}
                      </a>
                    </>
                  )}
                </span>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{row.groups.join(', ')}</td>
              <td className="px-4 py-3">
                <span className="block text-base font-semibold whitespace-nowrap tabular-nums">{formatMoney(row.due, locale)}</span>
                <span className="text-muted">{row.paidAt ? `${t('debt.lastPaid')}: ${formatShortDate(row.paidAt)}` : t('debt.never')}</span>
              </td>
              <td className="px-4 py-2">
                <div className="flex flex-wrap items-start gap-2 lg:justify-end">
                  <Link href={`/admin/desk?student=${row.id}`} className="btn btn-secondary px-3! whitespace-nowrap">
                    {t('desk.take')}
                  </Link>
                  <ActionButton
                    label={t('debt.remind')}
                    path="/api/admin/debts"
                    body={{ userId: row.id }}
                    className="btn btn-secondary px-3! whitespace-nowrap"
                    done={t('debt.reminded')}
                  />
                </div>
              </td>
            </tr>
          ))}
        </TableCard>
      )}
      <Pager page={page} pages={Math.ceil(debtors.length / PAGE_SIZE)} href={(next) => `/admin/debts?page=${next}`} />
    </AdminPage>
  );
}
