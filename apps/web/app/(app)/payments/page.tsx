import { getTuition, MAX_PAYMENT, MIN_PAYMENT, quickAmounts } from '@voyage/db';
import { economyConfig, formatMoney, formatShortDate, formatTime } from '@voyage/shared';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { PayForm } from '@/components/features/pay-form';
import { PremiumCard } from '@/components/features/premium-card';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { requireFeature } from '@/lib/features';
import { activeProviders } from '@/lib/payments';
import { requireStudent, type SessionUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('payments'))('title') });
const TABS = ['tuition', 'premium', 'history'] as const;
const TONE = { PENDING: 'text-warning', PAID: 'text-success', CANCELLED: 'text-muted', REFUNDED: 'text-accent' } as const;

export default async function PaymentsPage({ searchParams }: PageProps<'/payments'>) {
  const [user, query, t] = [await requireStudent(), await searchParams, await getTranslations('payments')];
  await requireFeature('payments');
  const tab = TABS.find((item) => item === query.tab) ?? 'tuition';
  return (
    <div className="max-w-4xl space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <LinkTabs label={t('title')} tabs={TABS.map((item) => ({ href: `/payments?tab=${item}`, label: t(`tab.${item}`), active: item === tab }))} />
      {tab === 'tuition' && <Tuition user={user} />}
      {tab === 'premium' && <PremiumCard userId={user.id} />}
      {tab === 'history' && <History userId={user.id} />}
    </div>
  );
}

async function Tuition({ user }: { user: SessionUser }) {
  const [t, locale, tuition, branch] = await Promise.all([
    getTranslations('payments'),
    getLocale(),
    getTuition(db(), user.id),
    user.branchId ? db().branch.findUnique({ where: { id: user.branchId }, select: { name: true, reminderDays: true } }) : null,
  ]);
  const rows: [string, string][] = [
    [t('student'), `${user.surname} ${user.name}`],
    [t('branch'), branch?.name ?? '—'],
    [t('group'), tuition.groups.join(', ') || '—'],
    [t('monthly'), formatMoney(tuition.monthly, locale)],
    ...(tuition.credit > 0 ? [[t('credit'), formatMoney(tuition.credit, locale)] as [string, string]] : []),
  ];
  const days = branch?.reminderDays.length ? branch.reminderDays : economyConfig.payments.reminderDays;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 md:grid-cols-2">
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">{t('details')}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {rows.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-muted">{name}</dt>
              <dd className="text-right font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="border-border flex items-baseline justify-between gap-3 border-t pt-3">
          <span className="font-semibold">{t('due')}</span>
          <span className="font-display text-2xl font-bold tabular-nums">{formatMoney(tuition.due, locale)}</span>
        </p>
        <p className="text-muted text-sm">{t('reminder', { days: days.join(', ') })}</p>
      </section>
      <section className="card">
        <PayForm amounts={quickAmounts(tuition)} min={MIN_PAYMENT} max={MAX_PAYMENT} providers={activeProviders().map(({ key, label }) => ({ key, label }))} />
      </section>
    </div>
  );
}

async function History({ userId }: { userId: string }) {
  const [t, plans, locale, rows] = await Promise.all([
    getTranslations('payments'),
    getTranslations('premium'),
    getLocale(),
    db().payment.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
  ]);
  if (!rows.length) return <Empty text={t('noHistory')} />;
  return (
    <ul className="card divide-border divide-y py-2!">
      {rows.map((payment) => (
        <li key={payment.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <div>
            <p className="font-semibold tabular-nums">
              {formatMoney(payment.amountSom, locale)}{' '}
              <span className="text-muted font-normal">
                {t(`type.${payment.type}`)}
                {payment.plan && `, ${plans(`plans.${payment.plan as 'month'}`)}`}
              </span>
            </p>
            <p className="text-muted text-sm">
              {formatShortDate(payment.createdAt)} {formatTime(payment.createdAt)}
              {payment.receiptNo && `. ${t('receiptNo')}: ${payment.receiptNo}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className={`font-semibold ${TONE[payment.state]}`}>{t(`state.${payment.state}`)}</span>
            {payment.receiptNo && (
              <a href={`/api/payments/${payment.id}/receipt`} className="text-accent inline-flex min-h-11 items-center font-medium underline">
                PDF
              </a>
            )}
            {payment.state === 'PENDING' && (
              <ActionButton label={t('cancel')} path={`/api/payments/${payment.id}`} method="DELETE" confirm={{ title: t('cancel'), text: t('cancelText') }} />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
