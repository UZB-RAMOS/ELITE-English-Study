import { formatMoney } from '@voyage/shared';
import { getLocale, getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { db } from '@/lib/db';
import { mockProvider } from '@/lib/payments/mock';
import { requireUser } from '@/lib/session';

type Props = PageProps<'/payments/mock/[paymentId]'>;
/** Stands in for the provider's checkout page on a developer's computer. */
export default async function MockCheckout({ params }: Props) {
  const [user, { paymentId }, t, locale] = [await requireUser('STUDENT'), await params, await getTranslations('payments'), await getLocale()];
  const payment = mockProvider.configured() ? await db().payment.findFirst({ where: { id: paymentId, userId: user.id, provider: 'mock' } }) : null;
  if (!payment) return <NotFoundTile />;
  const after = `/payments/result?id=${payment.id}`;
  return (
    <div className="card mx-auto max-w-md space-y-4">
      <p className="text-warning font-semibold">{t('mockNote')}</p>
      <h1 className="page-title">{t('mockTitle')}</h1>
      <p className="font-display text-3xl font-bold tabular-nums">{formatMoney(payment.amountSom, locale)}</p>
      <div className="grid gap-2">
        {(
          [
            ['PAID', 'btn btn-primary w-full'],
            ['CANCELLED', 'btn btn-secondary w-full'],
          ] as const
        ).map(([state, className]) => (
          <ActionButton key={state} label={t(`mock.${state}`)} path={`/api/payments/${payment.id}/mock`} body={{ state }} after={after} className={className} />
        ))}
      </div>
    </div>
  );
}
