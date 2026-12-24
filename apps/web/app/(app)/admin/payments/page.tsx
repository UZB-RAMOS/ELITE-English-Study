import { PaymentState } from '@voyage/db';
import { formatMoney, formatShortDate, formatTime } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage, Pager, TableCard } from '@/components/admin/shell';
import { Dialog } from '@/components/ui/dialog';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { PAGE_SIZE } from '@/lib/admin/store';
import { db } from '@/lib/db';
import { PROVIDERS } from '@/lib/payments';
import { requireUser } from '@/lib/session';

export default async function AdminPayments({ searchParams }: PageProps<'/admin/payments'>) {
  const [user, query, t, locale] = [await requireUser('SUPER_ADMIN', 'BRANCH_ADMIN'), await searchParams, await getTranslations(), await getLocale()];
  const boss = user.role === 'SUPER_ADMIN';
  const state = Object.values(PaymentState).find((item) => item === query.state) ?? 'PAID';
  const page = Math.max(0, Math.min(10_000, Number(query.page) || 0));
  const circle = boss ? {} : { branchId: user.branchId ?? '-' };
  const where = { state, user: circle };
  const [rows, total, odd, premium, branches] = await Promise.all([
    db().payment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: { select: { login: true, surname: true, name: true } } },
    }),
    db().payment.count({ where }),
    boss ? db().paymentWebhook.findMany({ where: { outcome: { in: ['REJECTED', 'UNKNOWN', 'WRONG_AMOUNT'] } }, orderBy: { createdAt: 'desc' }, take: 20 }) : [],
    db().subscription.count({ where: { activeUntil: { gt: new Date() }, user: circle } }),
    db().branch.findMany({ where: boss ? {} : { id: user.branchId ?? '-' }, orderBy: { name: 'asc' }, select: { id: true, name: true, reminderDays: true } }),
  ]);
  return (
    <AdminPage
      title={t('admin.screen.payments')}
      actions={
        <a href="/api/admin/payments" download className="btn btn-secondary">
          CSV
        </a>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t('admin.manualPayment')}</h2>
          <PostForm path="/api/admin/payments" submit={t('admin.recordPayment')} success={t('admin.saved')}>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('admin.field.login')}</span>
              <input name="login" required maxLength={60} className="field" />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('payments.amount')}</span>
              <input type="number" name="amountSom" min={1000} max={50000000} required className="field" />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('admin.reason')}</span>
              <input name="note" required minLength={3} maxLength={200} className="field" />
            </label>
          </PostForm>
        </section>
        <section className="card space-y-4">
          <h2 className="text-lg font-bold">{t('admin.checks')}</h2>
          <p>{t('admin.subscribers', { count: premium })}</p>
          <div>
            <h3 className="font-semibold">{t('admin.reminders')}</h3>
            <ul>
              {branches.map((branch) => (
                <li key={branch.id} className="flex flex-wrap justify-between gap-x-3 py-1">
                  <span>{branch.name}</span>
                  <span className="tabular-nums">{t('admin.reminderDays', { days: branch.reminderDays.join(', ') })}</span>
                </li>
              ))}
            </ul>
            {boss && (
              <Link href="/admin/data/branches" className="text-accent inline-flex min-h-11 items-center font-medium underline">
                {t('admin.remindersEdit')}
              </Link>
            )}
          </div>
          {boss && (
            <>
              <ul className="space-y-1">
                {PROVIDERS.map((provider) => (
                  <li key={provider.key} className="flex justify-between gap-3">
                    <span>{provider.label}</span>
                    <span className={provider.configured() ? 'text-success' : 'text-muted'}>
                      {t(provider.configured() ? 'admin.connected' : 'admin.notConnected')}
                    </span>
                  </li>
                ))}
              </ul>
              <h3 className="font-semibold">{t('admin.oddWebhooks')}</h3>
              {odd.length === 0 ? (
                <p className="text-success">{t('admin.noOdd')}</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {odd.map((row) => (
                    <li key={row.id}>
                      {formatShortDate(row.createdAt)} {formatTime(row.createdAt)}, {row.provider}: {t(`admin.webhook.${row.outcome as 'REJECTED'}`)}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      </div>
      <LinkTabs
        label={t('admin.screen.payments')}
        tabs={Object.values(PaymentState).map((item) => ({
          href: `/admin/payments?state=${item}`,
          label: t(`payments.state.${item}`),
          active: item === state,
        }))}
      />
      {rows.length === 0 ? (
        <Empty text={t('admin.empty')} />
      ) : (
        <TableCard
          label={t('admin.screen.payments')}
          head={[
            t('payments.receiptNo'),
            t('admin.student'),
            t('payments.purpose'),
            t('payments.amount'),
            t('payments.provider'),
            t('admin.day'),
            ...(boss ? [t('admin.decision')] : []),
          ]}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="px-4 py-3 font-mono">{row.receiptNo ?? '—'}</td>
              <td className="px-4 py-3">
                {row.user.surname} {row.user.name}
                <span className="text-muted block">{row.user.login}</span>
              </td>
              <td className="px-4 py-3">{t(`payments.type.${row.type}`)}</td>
              <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatMoney(row.amountSom, locale)}</td>
              <td className="px-4 py-3">{row.provider === 'manual' ? t('admin.byHand') : row.provider}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                {formatShortDate(row.createdAt)} {formatTime(row.createdAt)}
              </td>
              {boss && (
                <td className="px-4 py-2">
                  {row.state === 'PAID' && (
                    <Dialog
                      title={t('admin.refundTitle')}
                      description={t('admin.refundHint')}
                      trigger={
                        <button type="button" className="btn btn-secondary">
                          {t('admin.markRefund')}
                        </button>
                      }
                    >
                      <PostForm path={`/api/admin/payments/${row.id}`} submit={t('admin.markRefund')} success={t('admin.saved')}>
                        <label className="grid gap-1 text-sm font-medium">
                          <span>{t('admin.reason')}</span>
                          <input name="note" required minLength={3} maxLength={200} className="field" />
                        </label>
                      </PostForm>
                    </Dialog>
                  )}
                </td>
              )}
            </tr>
          ))}
        </TableCard>
      )}
      <Pager page={page} pages={Math.ceil(total / PAGE_SIZE)} href={(next) => `/admin/payments?state=${state}&page=${next}`} />
    </AdminPage>
  );
}
